# Mode Operatoire - Deploiement sur AlwaysData

## Prerequis

- Un compte AlwaysData (gratuit ou payant)
- Les fichiers du projet Paris Fantome

---

## Etape 1 : Creer la base de donnees MySQL

### 1.1 Acceder a phpMyAdmin

1. Connectez-vous a votre espace AlwaysData : https://admin.alwaysdata.com
2. Dans le menu de gauche, cliquez sur **Bases de donnees** > **MySQL**
3. Cliquez sur **Ajouter une base de donnees**
4. Nommez-la (ex: `votrecompte_parisfantome`)
5. Notez les informations :
   - **Hote** : `mysql-votrecompte.alwaysdata.net`
   - **Utilisateur** : `votrecompte` (ou celui que vous creez)
   - **Mot de passe** : celui que vous definissez
   - **Nom de la BDD** : `votrecompte_parisfantome`

### 1.2 Importer le script SQL

1. Cliquez sur l'icone **phpMyAdmin** a cote de votre base
2. Dans phpMyAdmin, selectionnez votre base de donnees dans la colonne de gauche
3. Cliquez sur l'onglet **Importer**
4. Cliquez sur **Choisir un fichier** et selectionnez `database.sql`
5. Cliquez sur **Executer**
6. Verifiez que les tables sont creees : `users`, `games`, `steps`, `history`, `completed_steps`

---

## Etape 2 : Deployer les fichiers du site

### 2.1 Acceder au gestionnaire de fichiers

1. Dans le menu AlwaysData, cliquez sur **Fichiers**
2. Naviguez vers le dossier de votre site (ex: `/www/parisfantome/`)
3. Si le dossier n'existe pas, creez-le

### 2.2 Uploader les fichiers

Uploadez les fichiers suivants :
```
/www/parisfantome/
  ├── server.js
  ├── package.json
  ├── package-lock.json
  ├── .env                 (a creer - voir etape 3)
  └── public/
      ├── index.html
      ├── css/
      ├── js/
      └── ...
```

**Methode recommandee** : Utilisez SFTP avec FileZilla ou WinSCP
- Hote : `sftp-votrecompte.alwaysdata.net`
- Utilisateur : votre identifiant AlwaysData
- Mot de passe : votre mot de passe AlwaysData

---

## Etape 3 : Configurer les variables d'environnement

### 3.1 Creer le fichier .env

Dans le dossier de votre site, creez un fichier `.env` avec le contenu suivant :

```env
PORT=8100
SESSION_SECRET=CHANGEZ_CECI_PAR_UNE_CHAINE_ALEATOIRE_LONGUE
NODE_ENV=production

DB_HOST=mysql-votrecompte.alwaysdata.net
DB_USER=votrecompte
DB_PASSWORD=votre_mot_de_passe_mysql
DB_NAME=votrecompte_parisfantome
```

**Important** :
- Remplacez `votrecompte` par votre identifiant AlwaysData
- Generez un SESSION_SECRET securise (ex: chaine de 32 caracteres aleatoires)

---

## Etape 4 : Configurer le site Node.js

### 4.1 Creer le site

1. Dans le menu AlwaysData, cliquez sur **Sites**
2. Cliquez sur **Ajouter un site**
3. Remplissez :
   - **Adresses** : `votrecompte.alwaysdata.net` (ou votre domaine)
   - **Type** : **Node.js**
   - **Repertoire racine** : `/www/parisfantome/`
   - **Fichier d'application** : `server.js`
   - **Version Node.js** : 18.x ou superieur (LTS recommande)

### 4.2 Configuration avancee

Dans les options avancees du site :
- **Commande de demarrage** : `node server.js`
- **Variables d'environnement** : Vous pouvez aussi les definir ici au lieu du .env

---

## Etape 5 : Installer les dependances

### 5.1 Acceder au SSH

1. Dans le menu AlwaysData, cliquez sur **Acces distant** > **SSH**
2. Activez l'acces SSH si ce n'est pas fait
3. Connectez-vous en SSH :
   ```bash
   ssh votrecompte@ssh-votrecompte.alwaysdata.net
   ```

### 5.2 Installer les modules Node

```bash
cd www/parisfantome
npm install
```

---

## Etape 6 : Demarrer et verifier

### 6.1 Redemarrer le site

1. Retournez dans **Sites** sur AlwaysData
2. Cliquez sur votre site
3. Cliquez sur **Redemarrer**

### 6.2 Verifier le fonctionnement

1. Accedez a votre site : `https://votrecompte.alwaysdata.net`
2. Testez :
   - La page d'accueil s'affiche
   - L'inscription fonctionne
   - La connexion fonctionne
   - Les jeux s'affichent (les jeux de demo)
   - La creation de jeu fonctionne

### 6.3 Verifier les logs en cas de probleme

1. Dans **Sites**, cliquez sur votre site
2. Consultez les **Logs** pour voir les erreurs eventuelles

---

## Etape 7 : Gestion via phpMyAdmin

### Voir les utilisateurs inscrits
```sql
SELECT id, username, email, created_at FROM users;
```

### Voir tous les jeux
```sql
SELECT g.*, u.username as creator_name
FROM games g
JOIN users u ON g.creator_id = u.id;
```

### Publier/Depublier un jeu
```sql
-- Publier le jeu ID 5
UPDATE games SET is_published = 1 WHERE id = 5;

-- Depublier le jeu ID 5
UPDATE games SET is_published = 0 WHERE id = 5;
```

### Voir les etapes d'un jeu
```sql
SELECT * FROM steps WHERE game_id = 1 ORDER BY step_order;
```

### Supprimer un utilisateur et ses donnees
```sql
-- Attention : supprime aussi ses jeux et historiques (CASCADE)
DELETE FROM users WHERE id = 5;
```

---

## Resume des informations a noter

| Element | Valeur |
|---------|--------|
| URL du site | `https://votrecompte.alwaysdata.net` |
| Hote MySQL | `mysql-votrecompte.alwaysdata.net` |
| phpMyAdmin | Via l'admin AlwaysData |
| SSH | `ssh-votrecompte.alwaysdata.net` |
| SFTP | `sftp-votrecompte.alwaysdata.net` |

---

## Depannage

### Le site ne demarre pas
- Verifiez les logs dans l'admin AlwaysData
- Verifiez que le fichier `.env` existe et est bien configure
- Verifiez que `npm install` a ete execute

### Erreur de connexion a la base de donnees
- Verifiez les credentials dans `.env`
- Verifiez que la base existe dans phpMyAdmin
- Verifiez que les tables ont ete importees

### Les jeux ne s'affichent pas
- Verifiez dans phpMyAdmin que `is_published = 1` pour les jeux
- Executez le script SQL de demo si la base est vide

### Compte de demo
- Email : `demo@parisfantome.fr`
- Mot de passe : `demo123`
