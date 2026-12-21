# BAKTUS ÉLECT — site V22 et applications séparées

## Architecture conservée
- Site internet V22 : racine du dépôt, administration historique `/admin`.
- Application CLIENT : `/app/`.
- Application ADMIN : `/admin-app/`.
- La migration ci-dessous ne modifie pas `public.admin_users`, ni les tables et fonctions du site V22.
- Les applications CLIENT et ADMIN restent distinctes du site et de son administration.
- Les sessions locales CLIENT et ADMIN utilisent des clés de stockage séparées.

## Adresses
- Site : https://baktuselect-serv.github.io/baktuselect-serv/
- CLIENT : https://baktuselect-serv.github.io/baktuselect-serv/app/
- ADMIN : https://baktuselect-serv.github.io/baktuselect-serv/admin-app/

## Déploiement GitHub
1. Décompresser le ZIP.
2. Envoyer le contenu du dossier `baktuselect-serv-main` à la racine du dépôt `baktuselect-serv`.
3. Conserver les dossiers `app`, `admin-app`, `assets` et les fichiers du site V22.
4. Ne pas remplacer/supprimer les fichiers historiques du site V22 par une version provenant d'un autre projet.
5. Attendre GitHub Pages, puis ouvrir séparément les deux applications.
6. Fermer complètement les anciennes applications installées, les rouvrir avec Internet et laisser le nouveau service worker charger la version actualisée.

## Comptes ADMIN — attribution prévue
- `josuebakoko2018@gmail.com` : Directeur général et seul compte autorisé à approuver/refuser les publications et gérer les accès ADMIN.
- `contact.baktuselect.sarlu@gmail.com` : administrateur secondaire. Il peut préparer et modifier ses propres contenus non publiés, mais ne peut pas les publier.
- Les deux comptes doivent déjà exister dans Supabase Authentication > Users avant d'exécuter la migration.
- La migration vérifie les deux adresses et s'arrête avec un message explicite si l'un des comptes est absent. Elle ne supprime aucun utilisateur Auth.

## Migration Supabase obligatoire
1. Ouvrir le projet Supabase configuré dans `supabase-config.js`.
2. Ouvrir SQL Editor > New query.
3. Copier le contenu complet de `BAKTUS-APPLICATIONS-MIGRATION-2026.sql`, puis cliquer sur Run.
4. Vérifier que l'exécution se termine sans erreur.
5. Ne pas exécuter les anciens scripts de configuration qui rétablissent une politique permettant aux administrateurs de publier directement.

La migration :
- attribue le rôle Directeur général à `josuebakoko2018@gmail.com` ;
- remet `contact.baktuselect.sarlu@gmail.com` en administrateur secondaire ;
- crée les statuts brouillon, en attente, publié, refusé et archivé ;
- retire les écritures directes sur les contenus et les remplace par des fonctions contrôlées côté base de données ;
- permet aux clients de lire uniquement les contenus publiés et actifs ;
- ajoute un journal d'audit des validations et opérations d'administration ;
- permet au Directeur général d'ajouter un compte Auth existant, de suspendre/réactiver ou de retirer ses droits ADMIN ;
- conserve les photos de profil CLIENT dans le bucket `avatars`.

## Circuit de publication
1. Un administrateur prépare un contenu et clique sur « Soumettre pour validation ».
2. Le contenu passe en attente et reste invisible aux clients.
3. Le Directeur général voit la file « Publications en attente ».
4. Lui seul peut approuver et publier, ou refuser le contenu.
5. Toute décision est contrôlée par Supabase, pas seulement par l'interface.

## Gestion des comptes ADMIN
Pour ajouter un administrateur : créer d'abord son compte dans Supabase Authentication > Users, puis le Directeur général saisit son adresse dans « Ajouter un compte administrateur ».
La suspension ou le retrait bloque les droits de l'application. Le compte Supabase Auth n'est pas supprimé.

## Limite de révocation de session
La suspension RLS empêche l'administrateur suspendu d'accéder aux données protégées dès sa prochaine requête et l'interface ferme sa session lors du contrôle périodique. Cette migration ne révoque pas matériellement tous les jetons Auth déjà émis sur ses appareils. Une révocation globale immédiate des sessions nécessite une fonction serveur/Edge Function sécurisée avec la clé `service_role`, qui ne doit jamais être placée dans le navigateur.

## Fonctions et limites
- CLIENT : création/connexion, maintien de session, paramètres, photo de profil, accès aux quatre branches.
- ADMIN : gestion de contenus, soumission pour validation, file d'approbation pour le Directeur général, gestion des comptes ADMIN.
- Les paiements, commandes, notifications push et messagerie ne sont pas activés dans cette version.
- Les statistiques de démonstration ne sont pas ajoutées.
- Ne jamais placer la clé `service_role` dans un fichier JavaScript public. `supabase-config.js` doit contenir uniquement la clé anon/publishable.
