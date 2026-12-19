# BAKTUS ÉLECT — site V22 et applications séparées

## Éléments conservés
- Le site V22 reste à la racine du dépôt et conserve son administration historique `/admin`.
- L’application CLIENT est dans `/app/`.
- L’application ADMIN indépendante est dans `/admin-app/`.
- Les tables `admin_users` et les accès du site V22 ne sont pas modifiés par la migration BAKTUS des applications.

## Adresses après publication GitHub Pages
- Site : `https://baktuselect-serv.github.io/baktuselect-serv/`
- CLIENT : `https://baktuselect-serv.github.io/baktuselect-serv/app/`
- ADMIN : `https://baktuselect-serv.github.io/baktuselect-serv/admin-app/`

## Déploiement
1. Décompresser le ZIP.
2. Envoyer le contenu du dossier `baktuselect-serv-main` dans le dépôt GitHub `baktuselect-serv`, à la racine, en conservant les dossiers `app`, `admin-app` et `assets`.
3. Ne pas déplacer `index.html` du site ni supprimer les fichiers existants du site.
4. Attendre la publication GitHub Pages puis ouvrir séparément les deux applications.

## Migration Supabase à exécuter
1. Ouvrir le projet Supabase déjà configuré dans `supabase-config.js`.
2. Dans SQL Editor, exécuter d'abord `APP-ADMIN-SUPABASE-SETUP.sql` si les tables `app_admin_users` et `app_content` ne sont pas déjà présentes. Si elles existent déjà, ne pas recréer les tables.
3. Exécuter ensuite `BAKTUS-APPLICATIONS-MIGRATION-2026.sql`.
4. Dans Authentication > Users, repérer le compte réservé à l'administration de l'application (pas celui du site V22), copier son UUID.
5. Dans SQL Editor, promouvoir ce compte en directeur général de l'application en remplaçant l'UUID :

```sql
update public.app_admin_users
set is_general_admin = true, role = 'directeur_general', is_active = true
where user_id = 'UUID_DU_DIRECTEUR_GENERAL_APP';
```

6. Pour ajouter un administrateur secondaire, créer son compte dans Authentication > Users, puis exécuter :

```sql
insert into public.app_admin_users(user_id,email,role,is_general_admin,is_active)
values ('UUID_ADMIN','adresse-admin@exemple.com','admin',false,true);
```

## Fonctions incluses dans cette mise à jour
- Icône Android CLIENT bleu marine/doré/crème et icône ADMIN vert profond/doré/crème. Le logo officiel original est placé dans un cercle sans être redessiné.
- Logo circulaire dans les écrans intérieurs des deux applications.
- CLIENT : ajout, remplacement et suppression de la photo de profil (bucket Supabase Storage `avatars`, migration SQL requise).
- CLIENT : consultation des contenus publiés dans les quatre branches. Les contenus proviennent de `app_content` et ne sont pas des données fictives.
- ADMIN : création, modification et archivage des contenus dans les quatre branches.
- ADMIN : contrôle réservé au directeur général pour suspendre ou réactiver les autres comptes administrateurs, individuellement ou tous ensemble. La suspension bloque l'accès aux données via les règles RLS et l'interface vérifie régulièrement l'autorisation.

## Limites à connaître
- La suspension bloque l'accès aux données de l'application et ferme l'interface lors du prochain contrôle. Elle ne supprime pas elle-même le jeton Auth Supabase du téléphone de l'administrateur ciblé.
- Les fonctions de paiement, commandes, suivi, messagerie, notifications push et gestion complète des comptes clients ne sont pas activées dans cette mise à jour.
- Les permissions détaillées par module ne sont pas encore configurables depuis l'interface. Le rôle `directeur_general` est protégé ; les administrateurs secondaires disposent des droits de gestion de contenu selon les règles SQL présentes.
- Aucune statistique de démonstration n'est ajoutée. Le compteur Admin correspond aux contenus chargés pour la branche sélectionnée.

## Sécurité
Ne jamais placer une clé `service_role` dans le code du navigateur. `supabase-config.js` doit conserver uniquement la clé publique anon/publishable. La migration est additive et ne modifie pas l'administration historique du site V22.
