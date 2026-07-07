CREATE DATABASE IF NOT EXISTS bd_stand_up;
USE bd_stand_up;

CREATE TABLE users (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE configs (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    active_minutes INT NOT NULL DEFAULT 45,
    pause_minutes INT NOT NULL DEFAULT 5,
    user_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_configs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE history (
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    occurred_at DATETIME NOT NULL,
    active_minutes INT NOT NULL,
    pause_minutes INT NOT NULL DEFAULT 0,
    user_id INT NOT NULL,
    CONSTRAINT fk_history_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Dados de teste. Senha original de todos os usuários: senha123
-- Senha do Admin: admin123
-- (hash gerado com bcrypt, 10 rounds)
INSERT INTO users (name, email, password_hash, role) VALUES
('Ana Silva', 'ana.silva@email.com', '$2b$10$jTIcJqok9gIeipaJHp4sR.jHnPNfZeNVgK2MekjcJHPL4IOEy0HsG', 'user'),
('Carlos Souza', 'carlos.souza@email.com', '$2b$10$jTIcJqok9gIeipaJHp4sR.jHnPNfZeNVgK2MekjcJHPL4IOEy0HsG', 'user'),
('Beatriz Santos', 'beatriz.santos@email.com', '$2b$10$jTIcJqok9gIeipaJHp4sR.jHnPNfZeNVgK2MekjcJHPL4IOEy0HsG', 'user'),
('Admin User', 'admin@email.com', '$2b$10$fQ12Fw6Z8D/pP3wF7Vzg.O.btiqnE9GXNDFb9vVq6dEshEI3iJIUO', 'admin');

INSERT INTO configs (active_minutes, pause_minutes, user_id) VALUES
(30, 2, 1),
(45, 5, 2),
(60, 10, 3);

INSERT INTO history (occurred_at, active_minutes, pause_minutes, user_id) VALUES
('2026-06-01 10:30:00', 30, 2, 1),
('2026-06-02 08:47:23', 45, 5, 2);
