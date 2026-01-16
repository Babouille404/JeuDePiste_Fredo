-- =====================================================
-- Paris Fantome - Script de creation de base de donnees
-- Pour MySQL / phpMyAdmin (AlwaysData)
-- =====================================================

-- Supprimer les tables si elles existent (dans l'ordre des dependances)
DROP TABLE IF EXISTS completed_steps;
DROP TABLE IF EXISTS history;
DROP TABLE IF EXISTS steps;
DROP TABLE IF EXISTS games;
DROP TABLE IF EXISTS users;

-- =====================================================
-- TABLE: users
-- =====================================================
CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- TABLE: games
-- =====================================================
CREATE TABLE games (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    image_url VARCHAR(500),
    creator_id INT NOT NULL,
    is_published TINYINT(1) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (creator_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- TABLE: steps
-- =====================================================
CREATE TABLE steps (
    id INT AUTO_INCREMENT PRIMARY KEY,
    game_id INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    lore TEXT,
    anecdote TEXT,
    question TEXT NOT NULL,
    answer VARCHAR(255) NOT NULL,
    answer_type VARCHAR(50) DEFAULT 'text',
    options JSON,
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    radius INT DEFAULT 50,
    step_order INT NOT NULL,
    hint TEXT,
    FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- TABLE: history (parties en cours/terminees)
-- =====================================================
CREATE TABLE history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    game_id INT NOT NULL,
    current_step INT DEFAULT 0,
    is_completed TINYINT(1) DEFAULT 0,
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- TABLE: completed_steps
-- =====================================================
CREATE TABLE completed_steps (
    id INT AUTO_INCREMENT PRIMARY KEY,
    history_id INT NOT NULL,
    step_id INT NOT NULL,
    completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (history_id) REFERENCES history(id) ON DELETE CASCADE,
    FOREIGN KEY (step_id) REFERENCES steps(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- INDEX pour optimiser les requetes
-- =====================================================
CREATE INDEX idx_games_creator ON games(creator_id);
CREATE INDEX idx_games_published ON games(is_published);
CREATE INDEX idx_steps_game ON steps(game_id);
CREATE INDEX idx_steps_order ON steps(game_id, step_order);
CREATE INDEX idx_history_user ON history(user_id);
CREATE INDEX idx_history_game ON history(game_id);
CREATE INDEX idx_completed_history ON completed_steps(history_id);

-- =====================================================
-- DONNEES DE DEMO (optionnel)
-- Mot de passe: demo123 (hash bcrypt)
-- =====================================================
INSERT INTO users (username, email, password_hash) VALUES
('Demo User', 'demo@parisfantome.fr', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi');

-- Jeu 1: Mysteres du Marais
INSERT INTO games (title, description, image_url, creator_id, is_published) VALUES
('Mysteres du Marais', 'Plongez dans les secrets du quartier historique du Marais et decouvrez ses mysteres caches.', 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=800', 1, 1);

-- Etapes du Marais
INSERT INTO steps (game_id, title, lore, anecdote, question, answer, answer_type, options, latitude, longitude, radius, step_order, hint) VALUES
(1, 'Place des Vosges', 'La plus ancienne place de Paris vous attend. Autrefois lieu de duels et de rendez-vous secrets, elle garde les traces d''un passe glorieux.', 'Construite entre 1605 et 1612, la Place des Vosges etait initialement appelee Place Royale. Victor Hugo y vecut au numero 6.', 'Quel celebre ecrivain a habite cette place au XIXe siecle ?', 'Victor Hugo', 'qcm', '["Victor Hugo", "Emile Zola", "Honore de Balzac", "Alexandre Dumas"]', 48.85560000, 2.36610000, 50, 1, 'Il a ecrit "Les Miserables"'),
(1, 'Hotel de Sully', 'Ce magnifique hotel particulier Renaissance cache une cour interieure aux secrets bien gardes.', 'L''Hotel de Sully fut construit en 1625 et abrite aujourd''hui le Centre des monuments nationaux.', 'En quelle annee cet hotel fut-il construit ?', '1625', 'text', NULL, 48.85480000, 2.36520000, 50, 2, 'C''est au debut du XVIIe siecle'),
(1, 'Rue des Rosiers', 'Flanez dans cette rue emblematique du quartier juif, ou les parfums de falafels se melent a l''histoire.', 'La rue des Rosiers tire son nom des rosiers qui poussaient dans les jardins environnants au Moyen Age.', 'Quelle specialite culinaire est celebre dans cette rue ?', 'Falafel', 'qcm', '["Falafel", "Croissant", "Crepe", "Cassoulet"]', 48.85720000, 2.35960000, 50, 3, 'C''est une specialite du Moyen-Orient');

-- Jeu 2: Fantomes de Montmartre
INSERT INTO games (title, description, image_url, creator_id, is_published) VALUES
('Fantomes de Montmartre', 'Gravissez la butte Montmartre et decouvrez les fantomes des artistes qui hantent encore ces rues pavees.', 'https://images.unsplash.com/photo-1549144511-f099e773c147?w=800', 1, 1);

-- Etapes de Montmartre
INSERT INTO steps (game_id, title, lore, anecdote, question, answer, answer_type, options, latitude, longitude, radius, step_order, hint) VALUES
(2, 'Sacre-Coeur', 'Dominant Paris de son blanc eclatant, cette basilique veille sur la ville depuis plus d''un siecle.', 'Le Sacre-Coeur fut construit entre 1875 et 1914 en pierre de Chateau-Landon, qui blanchit au contact de l''eau.', 'Combien de marches faut-il monter pour atteindre le dome ?', '300', 'text', NULL, 48.88670000, 2.34310000, 50, 1, 'C''est un nombre rond entre 200 et 400'),
(2, 'Place du Tertre', 'Les artistes de rue perpetuent la tradition boheme de Montmartre sur cette petite place animee.', 'Au XIXe siecle, cette place etait le coeur du village de Montmartre avant son rattachement a Paris en 1860.', 'Quel celebre peintre a vecu a Montmartre au debut du XXe siecle ?', 'Picasso', 'qcm', '["Picasso", "Monet", "Renoir", "Toulouse-Lautrec"]', 48.88650000, 2.34080000, 50, 2, 'Il a fonde le cubisme'),
(2, 'Moulin de la Galette', 'Ce moulin du XVIIe siecle a inspire de nombreux peintres impressionnistes.', 'Le Bal du moulin de la Galette, peint par Renoir en 1876, est l''un des tableaux les plus celebres de l''impressionnisme.', 'Quel peintre a immortalise le Bal du moulin de la Galette ?', 'Renoir', 'qcm', '["Renoir", "Monet", "Degas", "Cezanne"]', 48.88500000, 2.33880000, 50, 3, 'Ce tableau est expose au musee d''Orsay');
