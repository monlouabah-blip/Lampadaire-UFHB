# Lampadaires du campus UFHB

Le public signale un lampadaire (position, état, repère, photo). L'admin valide avant que ça s'affiche.

## Fichiers
- `supabase/schema.sql` : la base et ses règles de sécurité (déjà lancé dans le projet "Lampadaire")
- `index.html`, `css/style.css` : la page
- `js/config.js` : adresse et clé publishable du projet Supabase
- `js/app.js` : carte, signalement, espace admin

## Mettre en ligne
1. Coller la clé publishable dans `js/config.js` (jamais la clé secret).
2. Créer un dépôt GitHub, y envoyer ces fichiers.
3. GitHub > Settings > Pages > branche `main`, dossier racine.

## Limites
- Rien ne freine les envois en masse : surveiller la liste "À traiter".
- Une photo envoyée sans signalement reste stockée (la supprimer dans Supabase > Storage).
- Le GPS ne marche que sur une page en https (GitHub Pages convient).
