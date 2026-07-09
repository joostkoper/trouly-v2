-- Add is_public column to registries table
-- This column determines if a registry is publicly visible or private

ALTER TABLE registries 
ADD COLUMN is_public BOOLEAN DEFAULT false;

-- Update existing registries to be public by default
UPDATE registries 
SET is_public = false 
WHERE is_public IS NULL;

-- Add comment to explain the column
COMMENT ON COLUMN registries.is_public IS 'Determines if the registry is publicly visible after activation. Public direct RLS also requires activation_paid_at and no password_hash.';
