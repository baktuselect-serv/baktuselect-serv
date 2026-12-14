# BAKTUS ÉLECT SARLU — Livraison restructurée

Cette livraison sépare les deux interfaces conformément au cahier des charges.

## Adresses GitHub Pages
- **Administration (racine)** : `https://baktuselect-serv.github.io/baktuselect-serv/`
- **Application Client** : `https://baktuselect-serv.github.io/baktuselect-serv/app/`

L'administration conserve le tableau de bord Supabase existant et son contrôle du rôle administrateur. L'application Client est une interface distincte : elle ne contient pas le tableau de bord d'administration.

## Structure
- `index.html`, `admin.js`, `admin.css` : administration à la racine.
- `app/` : application client, authentification client, six services, réalisations, devis, inspections, PWA et interface FR/EN.
- `assets/` : photographies et logo fournis dans le ZIP d'origine.
- `icons/` : icônes PWA.
- `supabase-config.js` : configuration publique d'origine (clé anon uniquement).
- `supabase-schema.sql` : schéma initial d'origine, conservé.
- `SUPABASE-MIGRATION-ADDITIVE.sql` : extension additive proposée, sans suppression de tables ni de lignes.
- `legacy/` : copies des anciens fichiers client/administration combinés, conservées à titre de sauvegarde et non chargées par les applications.

## Fonctionnalités utilisables dans cette livraison
- Connexion et création de compte client par Supabase Auth.
- Déconnexion et demande de réinitialisation du mot de passe.
- Présentation publique des six services officiels exactement; la migration insère uniquement les libellés manquants et l'administration affiche ces six entrées officielles sans bouton d'ajout.
- Galerie de réalisations publiées (si les relations et politiques Supabase correspondantes sont en place).
- Envoi authentifié des demandes de devis et d'inspection.
- Ajout facultatif de photos/PDF (après application de la migration additive).
- Consultation de l'historique des devis et inspections (après application de la migration additive).
- Chargement des traductions Supabase quand des clés compatibles existent, avec dictionnaire français/anglais de secours.
- Tableau de bord administration existant conservé; son registre de tables a été étendu pour les tables Academy/Store/commandes/notifications après migration.

## Avant mise en production — étapes obligatoires
1. Faire une sauvegarde de la base Supabase.
2. Examiner le schéma réel déjà déployé et comparer avec `supabase-schema.sql` et `SUPABASE-MIGRATION-ADDITIVE.sql`.
3. Exécuter la migration additive uniquement après cette comparaison et validation. Le script ajoute des colonnes/tables/politiques et un bucket privé; il ne supprime pas de données.
4. Vérifier que `public.is_admin()` existe et que le compte autorisé est bien enregistré dans `public.admin_users`.
5. Vérifier les politiques RLS et les politiques Storage dans le projet Supabase réel.
6. Vérifier l'URL de redirection Auth pour `https://baktuselect-serv.github.io/baktuselect-serv/app/`.
7. Tester inscription, confirmation e-mail, connexion, devis, inspection, pièces jointes et affichage des réalisations avec un compte de test.
8. Choisir et intégrer un prestataire de paiement avant toute vente payante. Aucune page web ne doit pouvoir confirmer un paiement elle-même.

## Limites connues / modules à terminer
Cette livraison constitue une restructuration fonctionnelle et une base de déploiement, pas la certification de toutes les fonctions du cahier des charges. Les paiements réels, le téléchargement sécurisé des produits numériques, les cours vidéo, le suivi de progression, le panier et le cycle de commande, les candidatures formateurs détaillées, les notifications automatiques, les exports de rapports et la gestion avancée des traductions nécessitent encore des développements et/ou des fonctions serveur dédiées. Les catalogues Academy et Tech Store affichent un message d'activation tant que les tables et les contenus ne sont pas disponibles. Les statistiques d'administration existantes restent limitées aux tables déjà prises en charge par le tableau de bord.

## Sécurité
- Aucune clé `service_role` ne doit être intégrée dans le dépôt.
- La clé anon/public est destinée au navigateur, avec RLS obligatoire.
- L'interface d'administration n'est pas un secret : sa protection réelle repose sur Supabase Auth, `is_admin()` et les politiques RLS.
- Ne jamais marquer une commande comme payée depuis le navigateur. La confirmation doit venir d'un prestataire via une fonction serveur vérifiée.
