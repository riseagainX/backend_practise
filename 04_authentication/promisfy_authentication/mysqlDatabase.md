create database if not exists auth;

use auth;

create table if not exists users(
id INT auto_increment PRIMARY KEY,
fullName varchar(50) ,
email varchar(50) unique,
phoneNo varchar(20),
active int,
created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
last_login TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

alter table users add column ip_address varchar(50);

select *from users;

DROP TABLE IF EXISTS otp_verification;


CREATE TABLE otp_verification (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  otp VARCHAR(10) NOT NULL,
  expires_at DATETIME NOT NULL,
  used TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
alter table otp_verification add column last_sent timestamp default current_timestamp;
select *from otp_verification;