-- TRADEVERSE Migration 0006: Legal Document Versioning & User Consent Records

CREATE TABLE IF NOT EXISTS public.legal_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  version TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  sections JSONB NOT NULL DEFAULT '[]'::JSONB,
  effective_date DATE NOT NULL DEFAULT CURRENT_DATE,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_current BOOLEAN NOT NULL DEFAULT TRUE,
  requires_reconsent BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(slug, version)
);

CREATE INDEX IF NOT EXISTS idx_legal_docs_slug_current
  ON public.legal_documents(slug, is_current);

CREATE TABLE IF NOT EXISTS public.user_legal_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  terms_version TEXT NOT NULL,
  privacy_version TEXT NOT NULL,
  marketing_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
  cookie_analytics_consent BOOLEAN NOT NULL DEFAULT FALSE,
  consented_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  user_agent TEXT
);

CREATE INDEX IF NOT EXISTS idx_user_consents_user
  ON public.user_legal_consents(user_id, consented_at DESC);

ALTER TABLE public.legal_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_legal_consents ENABLE ROW LEVEL SECURITY;

-- Public can read all published legal documents without login
CREATE POLICY "Anyone reads legal documents"
  ON public.legal_documents FOR SELECT
  USING (TRUE);

-- Only super_admin or content_admin can manage legal documents
CREATE POLICY "Admins manage legal documents"
  ON public.legal_documents FOR ALL
  USING (
    public.has_admin_role(
      auth.uid(),
      ARRAY['super_admin', 'content_admin']::public.admin_role_type[]
    )
  );

-- Users can read their own consent records; admins can review all
CREATE POLICY "Owner or admin reads consents"
  ON public.user_legal_consents FOR SELECT
  USING (
    auth.uid() = user_id
    OR public.has_admin_role(
      auth.uid(),
      ARRAY['super_admin', 'support_admin', 'analytics_viewer']::public.admin_role_type[]
    )
  );

-- Users can insert their own consent record (immutable: no UPDATE/DELETE policy for users)
CREATE POLICY "User records own consent"
  ON public.user_legal_consents FOR INSERT
  WITH CHECK (auth.uid() = user_id);
