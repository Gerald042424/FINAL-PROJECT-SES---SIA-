CREATE DATABASE IF NOT EXISTS ses_enrollment_db;
USE ses_enrollment_db;

DROP TABLE IF EXISTS enrollments;
DROP TABLE IF EXISTS students;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(30) NOT NULL DEFAULT 'admin',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE students (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_no VARCHAR(30) NOT NULL UNIQUE,
  first_name VARCHAR(80) NOT NULL,
  last_name VARCHAR(80) NOT NULL,
  course VARCHAR(80) NOT NULL,
  year_level INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE enrollments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  term VARCHAR(30) NOT NULL,
  school_year VARCHAR(20) NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
  billing_id INT NULL,
  sync_status VARCHAR(40) NOT NULL DEFAULT 'PENDING',
  version INT NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_enrollment_student FOREIGN KEY (student_id) REFERENCES students(id)
);

INSERT INTO users (name, email, password_hash, role) VALUES
('SES Admin', 'admin@ses.local', '$2a$10$JeBIn08VY.aBZBJ00WZYzOm2X6NRCHDzVw8QmMRuHamyzrh3wWgGC', 'admin');

INSERT INTO students (student_no, first_name, last_name, course, year_level) VALUES
('2026-0001', 'Mika', 'Santos', 'BSIT', 3),
('2026-0002', 'Carlo', 'Reyes', 'BSIS', 3),
('2026-0003', 'Janelle', 'Cruz', 'BSCS', 2);
