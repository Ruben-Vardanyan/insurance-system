-- ============================================================
--  Task 15 migration — company ratings from customer reviews
--
--  For a database created BEFORE Task 15 (from the old insurance_db.sql + seed_data.sql).
--  A fresh install doesn't need this: docs/db/insurance_db.sql and seed_data.sql already
--  contain everything below. Run once:
--      mysql -u <user> -p insurance_system < docs/db/migrations/task15_company_review.sql
--
--  What it does:
--    1. adds insurance_company.rating_count
--    2. creates company_review
--    3. inserts the same demo reviews seed_data.sql has (INSERT IGNORE, so a re-run is a
--       no-op — uq_review_company_user stops duplicates). They reference seeded users 1–7.
--    4. moves insurance_company.rating from the old admin-typed 0–10 scale
--       (DECIMAL(3,1), CHECK 0–10) to the 5-star scale reviews use (DECIMAL(2,1),
--       CHECK 0–5), and recomputes every company's rating from its reviews. This
--       REPLACES the old typed-in numbers — which is the point of Task 15.
--
--  Written for MariaDB (the XAMPP default this project runs on), where the old
--  column-level CHECK belongs to the column definition, so MODIFY COLUMN drops it.
--  (On MySQL 8 the old check survives as `insurance_company_chk_1`; harmless, since
--  0–5 is inside 0–10, but it can be dropped by hand.)
-- ============================================================

USE insurance_system;

ALTER TABLE insurance_company
  ADD COLUMN rating_count INT UNSIGNED NOT NULL DEFAULT 0 AFTER rating;

-- Clear the old 0–10 values first: 9.2 doesn't satisfy the new CHECK (0–5). They're
-- recomputed from the reviews at the end of this file.
UPDATE insurance_company SET rating = NULL;
ALTER TABLE insurance_company
  MODIFY COLUMN rating DECIMAL(2,1) NULL,
  ADD CONSTRAINT chk_company_rating CHECK (rating BETWEEN 0 AND 5);

CREATE TABLE IF NOT EXISTS company_review (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id  INT UNSIGNED     NOT NULL,
  user_id     INT UNSIGNED     NOT NULL,
  stars       TINYINT UNSIGNED NOT NULL,
  comment     TEXT             NULL,
  is_hidden   BOOLEAN          NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_review_company FOREIGN KEY (company_id) REFERENCES insurance_company(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_review_user    FOREIGN KEY (user_id)    REFERENCES `user`(id)            ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT chk_review_stars  CHECK (stars BETWEEN 1 AND 5),
  UNIQUE KEY uq_review_company_user (company_id, user_id),
  INDEX idx_review_company (company_id, is_hidden, created_at),
  INDEX idx_review_user    (user_id)
);

INSERT IGNORE INTO company_review (company_id, user_id, stars, comment, created_at) VALUES
  (1, 1, 5, 'Վթարից հետո դիմումս արագ հաստատեցին, աշխատակիցները շատ օգնեցին։',              '2025-03-25 10:00:00'),
  (1, 3, 5, 'Պայմանները հստակ են, զանգերին միշտ պատասխանում են։',                            '2025-11-02 18:20:00'),
  (1, 7, 4, 'Քերծվածքի դիմումը մերժեցին, բայց պատճառը մանրամասն բացատրեցին։',               '2025-03-20 09:45:00'),
  (2, 4, 5, 'Կյանքի ապահովագրությունը ձևակերպեցին մեկ օրում։',                                '2024-02-10 12:00:00'),
  (2, 1, 4, 'Լավ ծածկույթ է, բայց գինը մի փոքր բարձր է։',                                     '2026-04-05 20:10:00'),
  (2, 2, 4, NULL,                                                                              '2026-03-15 08:30:00'),
  (3, 5, 4, 'Չեղարկումը հեշտ էր, գումարը վերադարձրին առանց խնդիրների։',                      '2025-05-10 14:00:00'),
  (4, 2, 4, 'Փարիզում բժշկական ծախսը ամբողջությամբ փոխհատուցեցին։',                           '2024-06-20 16:30:00'),
  (4, 6, 3, 'Կլինիկաների ցանկը փոքր է, հաճախ երկար սպասում եմ։',                              '2026-05-12 11:15:00'),
  (5, 7, 3, 'Ճամփորդության ընթացքում ամեն ինչ նորմալ էր, բայց կայքն անհարմար է։',           '2025-08-15 19:00:00');

UPDATE insurance_company c
SET c.rating = (SELECT ROUND(AVG(r.stars), 1) FROM company_review r
                WHERE r.company_id = c.id AND r.is_hidden = FALSE),
    c.rating_count = (SELECT COUNT(*) FROM company_review r
                      WHERE r.company_id = c.id AND r.is_hidden = FALSE);
