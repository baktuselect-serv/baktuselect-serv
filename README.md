# BAKTUS ÉLECT SARLU — version corrigée

Cette version corrige l'affichage des réalisations et sécurise la connexion administrateur.

## Photos
- Les 13 réalisations sont conservées.
- Les 36 photos réellement disponibles dans les éléments fournis sont toutes référencées et affichées.
- Toutes les photos d'une réalisation sont visibles directement dans sa carte et dans la fenêtre « Voir le projet ».
- Aucune image fictive « Photo à venir » n'est affichée lorsqu'une photo existe.
- Les images utilisent `object-fit: contain` pour éviter les recadrages et préserver leur ratio.

## Connexion administrateur
La connexion utilise exclusivement Supabase Auth (`signInWithPassword`). Aucun mot de passe n'est stocké dans le HTML/JavaScript.

Si votre identifiant est correct mais que le mot de passe est refusé, il faut réinitialiser le mot de passe du compte dans Supabase Auth > Users, puis se reconnecter. Le code du site ne peut pas connaître ni modifier un mot de passe Supabase sans accès administrateur sécurisé.

## Déploiement GitHub Pages
Remplacer les fichiers du dépôt par ceux de cette archive, en conservant le dossier `assets/` et `supabase-config.js` à la racine.

## Administration finale
- Exécuter `supabase-schema.sql` dans le SQL Editor Supabase.
- Créer l'utilisateur Auth administrateur puis insérer son UUID dans `public.admin_users`.
- Le tableau de bord vérifie `public.is_admin()` avant d'afficher les données privées.
- Les visites sont anonymisées : aucun IP n'est enregistré. La table `site_visits` est lisible uniquement par les administrateurs.

## Correction des formulaires
Si les formulaires « Demande d'inspection » ou « Demander un devis » affichent une erreur d'envoi, exécuter `FIX-FORMULAIRES-SUPABASE.sql` dans Supabase > SQL Editor. Les demandes reçues apparaissent ensuite dans Espace administrateur > Inspections et Espace administrateur > Demandes de devis.

### V20 — connexion administrateur
La connexion administrateur utilise désormais un client REST/Auth local (`assets/supabase-client.js`) au lieu de dépendre du chargement du SDK Supabase depuis un CDN externe. Cela évite l'erreur « Impossible de contacter le serveur » lorsque le CDN n'est pas accessible depuis le téléphone ou le réseau. La clé utilisée reste uniquement la clé publique/anon.


### V21 — chargement du module local
Les scripts de configuration et d’authentification utilisent maintenant le chemin de base du dépôt GitHub Pages, même lorsque la page est ouverte depuis une route interne comme /admin. Cela corrige le cas où le navigateur cherchait le module dans un sous-dossier et affichait « Le module Supabase n’a pas été chargé ».


## Architecture actuelle — décembre 2026
- Site V22 et son administration historique : conservés à la racine.
- Application CLIENT indépendante : `app/`.
- Application ADMIN indépendante : `admin-app/`.

## Circuit d'approbation des publications
Tout administrateur peut préparer un contenu, mais toute soumission passe en attente. Seul `josuebakoko2018@gmail.com` (Directeur général) peut approuver et publier. Le compte `contact.baktuselect.sarlu@gmail.com` est un administrateur secondaire sans pouvoir d'approbation.

La migration actuelle à utiliser est `BAKTUS-APPLICATIONS-MIGRATION-2026.sql`. Les anciens fichiers `APP-ADMIN-SUPABASE-SETUP.sql` et `APP-SUPABASE-SETUP.sql` sont obsolètes et ne doivent plus être exécutés. Voir `README-DEPLOIEMENT-APPLICATIONS.md`.
