-- SQL Server-compatible database and loans table
IF DB_ID(N'loan_management') IS NULL
BEGIN
  CREATE DATABASE loan_management;
END
USE loan_management;
GO

IF OBJECT_ID(N'dbo.loanslist', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.loanslist (
    id INT IDENTITY(1,1) PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    mobile VARCHAR(50) NOT NULL,
    email VARCHAR(200) NOT NULL,
    scheme VARCHAR(100) NOT NULL,
    max_amount DECIMAL(12,2) DEFAULT 0,
    requested_amount DECIMAL(12,2) DEFAULT 0,
    interest_percent DECIMAL(5,2) DEFAULT 0,
    interest_amount DECIMAL(12,2) DEFAULT 0,
    total_amount DECIMAL(12,2) DEFAULT 0,
    monthly_emi DECIMAL(12,2) DEFAULT 0,
    created_at DATETIME DEFAULT GETDATE()
  );
END
