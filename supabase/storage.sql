-- ToolMate Supabase Storage Configuration for `issue-photos`
-- Makes `issue-photos` public for triage, completion proof, and handover report uploads.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'issue-photos',
  'issue-photos',
  TRUE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public read issue-photos" ON storage.objects;
CREATE POLICY "Public read issue-photos"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'issue-photos');

DROP POLICY IF EXISTS "Allow upload issue-photos" ON storage.objects;
CREATE POLICY "Allow upload issue-photos"
  ON storage.objects
  FOR INSERT
  TO anon, authenticated, service_role
  WITH CHECK (bucket_id = 'issue-photos');

DROP POLICY IF EXISTS "Allow update issue-photos" ON storage.objects;
CREATE POLICY "Allow update issue-photos"
  ON storage.objects
  FOR UPDATE
  TO anon, authenticated, service_role
  USING (bucket_id = 'issue-photos')
  WITH CHECK (bucket_id = 'issue-photos');
