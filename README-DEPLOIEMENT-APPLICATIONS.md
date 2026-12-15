# BAKTUS ÉLECT — paquet V22 + deux applications séparées

## Architecture conservée

- **Site internet V22** : reste à la racine du dépôt. Son espace Admin historique reste sur `/admin` et continue d'utiliser ses tables et son contrôle `admin_users`.
- **Application Client** : `/application-client/`. Inscription et connexion des clients, puis accès aux quatre branches : BAKTUS ACADEMY, BAKTUS TECH STORE, BAKTUS ÉLECT SERVICES et BAKTUS DIGITAL.
- **Application Admin** : `/application-admin/`. Connexion séparée et vérification dédiée par la table `app_admins`. Elle gère les contenus publiés dans l'application Client.

Les deux nouvelles applications utilisent le même projet Supabase pour les données, mais les autorisations de l'Admin application reposent sur `app_admins`, qui est indépendante de `admin_users`. Créez un compte Auth distinct pour l'Admin application ; ne réutilisez pas le compte de l'Admin du site V22. Un compte client ordinaire ne reçoit aucun droit d'administration.

## Déploiement GitHub

1. Décompresser cette archive.
2. Remplacer le contenu du dépôt `baktuselect-serv` par le contenu de cette archive, sans déplacer les fichiers : `index.html` du site reste à la racine.
3. Conserver le dépôt sur la branche `main` et laisser GitHub Pages publier depuis la même source que le site V22.
4. Le site reste accessible à l'adresse habituelle. Les applications sont accessibles à :
   - `https://baktuselect-serv.github.io/baktuselect-serv/application-client/`
   - `https://baktuselect-serv.github.io/baktuselect-serv/application-admin/`

## Configuration Supabase — étape obligatoire pour les applications

1. Ouvrir le projet Supabase déjà référencé dans `supabase-config.js`.
2. Ouvrir **SQL Editor** et exécuter le fichier `APP-SUPABASE-SETUP.sql`.
3. Dans **Authentication > Users**, créer un nouvel utilisateur réservé à l'Admin de l'application (adresse et mot de passe dédiés). Ne pas utiliser le compte de l'Admin du site V22.
4. Copier l'UUID de ce nouvel utilisateur. Dans SQL Editor, exécuter la commande ci-dessous en remplaçant les deux valeurs :

```sql
insert into public.app_admins(user_id,email)
values ('UUID_DU_NOUVEL_ADMIN','adresse-admin-app@exemple.com');
```

5. L'Admin application se connecte ensuite sur `/application-admin/`. Un utilisateur Auth non inscrit dans `app_admins` sera refusé.
6. Les clients créent leur compte depuis `/application-client/`. Si la confirmation d'e-mail est activée dans Supabase, ils doivent confirmer leur adresse avant la première connexion.

## Contenu et limites de cette version

- Le site V22, son logo officiel, ses fichiers, son espace Admin `/admin` et ses scripts SQL historiques sont conservés dans l'archive.
- L'Admin application peut créer, modifier, publier/dépublier et supprimer les fiches de contenu des quatre branches. Les contenus publiés sont affichés dans l'application Client.
- Les images des fiches utilisent une URL d'image publique ; l'hébergement/téléversement d'images dans Supabase Storage n'est pas configuré dans cette version.
- Les six services officiels BAKTUS sont rappelés dans la rubrique Services ; les fiches détaillées peuvent être publiées depuis l'Admin application.
- Les paiements électroniques, les commandes avec suivi, les inscriptions aux formations, la messagerie et les notifications ne sont pas activés dans cette version. Aucun paiement n'est présenté comme opérationnel.
- Les nouvelles applications sont des PWA avec manifestes et service workers distincts. L'installation dépend de la publication HTTPS et des capacités du navigateur.

## Important

Le fichier `supabase-config.js` conserve la clé publique anon déjà présente dans V22. N'ajoutez jamais de clé `service_role` dans les fichiers web. Le SQL `APP-SUPABASE-SETUP.sql` crée des tables dédiées aux applications et ne remplace pas le schéma du site V22.
