BAKTUS ÉLECT SARLU — APPLICATION (première version de l'interface)

CONTENU
- app/index.html : écran d'accueil et espaces Academy, Tech Store, Services et Digital.
- app/app.css : interface responsive mobile et ordinateur.
- app/app.js : connexion Supabase Auth et lecture du rôle dans public.user_roles.

PRÉREQUIS
Le dépôt GitHub contient déjà supabase-config.js à sa racine. L'application charge ce fichier avec ../supabase-config.js. Ne copiez jamais une clé service_role dans le navigateur. La clé anon/public est la seule clé prévue ici.

INSTALLATION DANS LE DÉPÔT EXISTANT
1. Extraire le dossier app de cette archive.
2. Dans le dépôt GitHub baktuselect-serv/baktuselect-serv, créer un dossier nommé app (à la racine, au même niveau que index.html).
3. Ajouter les trois fichiers app/index.html, app/app.css et app/app.js dans ce dossier.
4. Enregistrer/committer les changements sur la branche main.
5. Ouvrir ensuite : https://baktuselect-serv.github.io/baktuselect-serv/app/

IMPORTANT — PÉRIMÈTRE DE CETTE VERSION
Cette livraison est une première interface navigable avec connexion Supabase Auth et lecture du rôle. Elle ne prétend pas encore fournir la gestion complète des commandes, paiements Mobile Money, cours, stocks, demandes techniques ou tableaux de bord. Ces fonctions nécessitent d'abord la vérification des colonnes exactes des tables existantes, les politiques RLS et l'intégration sécurisée des prestataires de paiement. Aucun SQL n'est à exécuter pour cette interface initiale.

Le site principal index.html n'est pas remplacé. Le logo original n'est pas modifié ni redessiné.
