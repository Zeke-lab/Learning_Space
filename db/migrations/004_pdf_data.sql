BEGIN;
-- Private PDF bytes inherit the existing export ownership policy and grants.
ALTER TABLE learning_space.exports ADD COLUMN pdf_data bytea
 CHECK (pdf_data IS NULL OR octet_length(pdf_data) <= 8388608);
CREATE UNIQUE INDEX exports_pdf_revision ON learning_space.exports(book_id,book_revision,format) WHERE format='pdf';
COMMIT;
