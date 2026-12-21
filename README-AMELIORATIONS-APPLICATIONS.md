# Corrections des applications BAKTUS ÉLECT

Cette version conserve les fichiers du site V22 à la racine. Les modifications fonctionnelles concernent les applications indépendantes `/app/` et `/admin-app/`.

## Contrôle des publications
- Tout administrateur peut préparer un contenu.
- Toute soumission passe à l'état « En attente du Directeur général ».
- Le contenu reste invisible aux clients jusqu'à approbation.
- Seul `josuebakoko2018@gmail.com` est Directeur général.
- `contact.baktuselect.sarlu@gmail.com` est un administrateur secondaire, sans pouvoir d'approbation.

## Gestion des administrateurs
- Ajout d'un compte Auth déjà créé dans Supabase.
- Suspension, réactivation et retrait des droits ADMIN par le Directeur général.
- Journal d'audit des actions importantes.
- Les règles sont appliquées dans Supabase (RLS et fonctions SECURITY DEFINER), et pas uniquement dans le navigateur.

## Client
- Conservation des fonctions existantes : compte client, session, paramètres et photo de profil.
- Les contenus affichés dans les quatre branches sont limités aux contenus publiés et actifs.

## Site V22
Aucun fichier historique du site à la racine n'a été modifié intentionnellement. La migration ne touche pas `public.admin_users` ni les politiques de l'administration du site.

Consulter `README-DEPLOIEMENT-APPLICATIONS.md` avant publication et exécution SQL.
