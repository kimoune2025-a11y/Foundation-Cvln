# 09 — Integration Matrix

- **Mission :** CVLN-GOV-RECON-001
- **Date :** 2026-10-12 (mise à jour 2026-12-15, journaux Render du jour : EV-P6-30, EV-P6-31)
- **Statut :** vivant — décrit les connexions **réellement codées et testées**, pas les connexions souhaitées
- **Architecture de référence :** registre canonique (baseline v2) ; Command Center sous CVLN Intelligence OS (DEC-0010), outil privé de pilotage (DEC-0006), autonome vis-à-vis d’Emergent (EV-P6-12)

Échelle utilisée pour chaque composant et chaque connexion :

| Niveau | Signification | Preuve exigée |
|---|---|---|
| **Présent** | Code dans une branche | Commit |
| **Fusionné** | Code sur `main` | Commit sur `main` |
| **Testé** | Test d’intégration réel exécuté, résultat connu | Exécution locale ou CI |
| **Déployé** | Service en ligne sur une infrastructure du groupe | URL et version observées |
| **Opérationnel** | Déployé, configuré et utilisé | Journaux ou résultat observé en production |

## 1. Inventaire des dépôts accessibles (2026-10-12)

`list_repos` ne renvoie que deux dépôts (compte personnel `kimoune2025-a11y`, R-19). Aucun autre composant de l’écosystème n’a de code connu.

| Dépôt | Visibilité | `main` | CI sur `main` | Pile | Dépendances externes |
|---|---|---|---|---|---|
| Foundation-Cvln (TECH-01) | Public | voir §6 | `Registry integrity` | Next.js 15.5.18, React 18, MongoDB | MongoDB (EXT-02), Google Fonts (EXT-03) |
| command-center (TECH-02) | Privé | voir §6 | `CI` : backend, frontend, docker, foundation-integration | FastAPI, React 19 (CRA/craco), MongoDB, nginx, Docker Compose | MongoDB (auto-hébergé), Google Fonts (EXT-03), API Foundation |

Branches restantes après intégration : voir §6. Aucun fichier de verrouillage n’est suivi dans Foundation (R-06) ; Command Center suit `frontend/yarn.lock`.

## 2. Composants de l’architecture et état technique

| Composant (registre) | Code | Niveau atteint | Commentaire |
|---|---|---|---|
| Registre canonique (`lib/registry`, Foundation) | Foundation | **Opérationnel** (CI d’intégrité ; lu en production par Command Center, EV-P6-30) | Source unique des 32 entités et 41 relations ; servi comme « CVLN Foundation Baseline v3 », schéma 1.1.0 |
| API du registre `/api/registry/*`, `/api/entities`, `/api/relations` | Foundation | **Opérationnel** (`cvln-foundation` sur Render, EV-P6-28 ; `/registry/export` consommé en production, EV-P6-30) | Lecture publique, sans écriture ; offre gratuite : premier appel exposé au délai de réveil |
| Formulaire de contact `/api/contact` | Foundation | **Fusionné, testé** ; usage en production `UNKNOWN` | `POST` public borné ; `GET` réservé au jeton `CONTACT_ADMIN_TOKEN` |
| CVLN Command Center (`ENT-CVLN-COMMAND-CENTER`, sous `ENT-CVLN-INTELLIGENCE-OS`) | command-center | **Opérationnel** (`cvln-command-center` sur Render, EV-P6-26 ; liaisons X-01, X-25 à X-27 observées, EV-P6-30) | Offre gratuite (EV-P6-31) ; pile Docker auto-hébergée toujours disponible |
| CVLN Agent Factory (TECH-05) | SRC-R3 | **Opérationnel** (`cvln-agent-factory` sur Render ; X-25 et X-27 observées, EV-P6-30) | Offre gratuite (EV-P6-31) ; raccordée au registre par X-16 ; identités de service prêtes : Laurentia, Meta CVLN, Factory Maker Studio, Command Center (EV-P6-31) |
| Laurent.ia (TECH-09) | SRC-R8 | **Déployé** (`Laurent.ia` sur Render, EV-P6-31) ; CVL Brain sans moteur autonome qualifié (X-28, EV-P6-30) | API de briefing protégée par clé ; mode d’inférence `embedded` observé |
| FREKCORE (TECH-06) | SRC-R5 | **Déployé** (`frekcoreAout2026` sur Render, EV-P6-31) ; contrat OpenAPI versionné | Autorité d’identité FREK-ID déclarée (C-22) ; émission en 503 au 2026-11-05 (R-30), état au 2026-12-15 `UNKNOWN` |
| CVLN Academy (TECH-12), Kiltikonet (TECH-07), Meta CVLN (TECH-08), KORA (TECH-10) | SRC-R12, R6, R7, R9 | **Déployé** : services Render `CVL-ACADEMY`, `Kiltikonet-Api`, `Metacvln-Sept2026`, `Kora inc` en ligne (EV-P6-31) ; version déployée non relevée | Voir [02](02-entity-inventory.md) §3. Seul `Kiltikonet-Api` n’est pas sur l’offre gratuite |
| FMS (`fms-api-eumo`) | Dépôt non examiné par la mission | **Déployé** (service Render en ligne, EV-P6-31) ; sert l’agrégat comptable lu par Command Center (X-26) | Rattachement au registre canonique `UNKNOWN` (aucun `registry_id` vérifié) |
| CVLN Intelligence OS (TECH-11), CVLN Brain | SRC-R16 (spécification) | `DOCUMENTED` | Spécification de 161 fichiers, pas d’application. Ne pas brancher Intelligence OS sur le registre sans décision (HIST-01) |
| FREK Chain, FREK Formats, CVLN Wallet | — | Non examiné séparément | Mini-wallet JCC présent dans Kiltikonet et Academy ; analyse juridique préalable (R-17) |
| LabelOS, Factory Maker Studio | — | `DOCUMENTED_ONLY` | Aucun dépôt identifié. Une identité de service « Factory Maker Studio » (orchestrate + `studio:qualify`) est prête côté Agent Factory (EV-P6-31) ; aucun appel observé |
| Structures & Entités (Culture Connect, Good Mood, …) | — | `DOCUMENTED_ONLY` | Entités, pas de logiciel |

## 3. Matrice des connexions

| # | De → vers | Contrat | Authentification / autorisation | Données | Tests | Niveau |
|---|---|---|---|---|---|---|
| X-01 | Command Center → Foundation : registre en direct | `GET {FOUNDATION_API_URL}/registry/export` ; contrôle `namespace = cvln`, `schema_version 1.x`, `validation.ok`, forme des entités et relations | Lecture publique côté Foundation ; déclenchement **admin** côté Command Center (`POST /api/entities/sync-registry`, `source=auto|live|snapshot`) | 32 entités (identifiant, nom, type, rôle, statut, rattachement `PART_OF`) → collection `entities` par `registry_id`. Entités sorties du registre **signalées, jamais supprimées** | `test_live_registry_sync_matches_foundation` (bout en bout, Foundation réelle) ; erreurs : Foundation injoignable → 502 explicite, URL absente → 502 | **Opérationnel** (EV-P6-30 : 32 entités, 41 relations, baseline v3, schéma 1.1.0 ; le premier essai expire pendant le réveil de Foundation, le second réussit) |
| X-02 | Command Center → Foundation : prospects du formulaire | `GET {FOUNDATION_API_URL}/contact` (liste JSON) | Jeton Bearer `FOUNDATION_CONTACT_TOKEN` = `CONTACT_ADMIN_TOKEN` de Foundation ; import **admin** (`POST /api/contacts/import-foundation`) | Nom, e-mail, message → contact de type `lead` ; une seule fois par message (registre `foundation_leads`, index unique ; un prospect supprimé n’est pas réimporté) | `test_contact_form_lead_reaches_command_center_once` (message posté sur Foundation → visible dans Command Center, 2ᵉ import sans doublon) ; mauvais jeton → 502 « HTTP 401 » ; jeton absent → 503 | **Fusionné, testé** ; en production `UNKNOWN` (jeton partagé non vérifié) |
| X-03 | Command Center : état des liaisons | `GET /api/integrations/status` (tout compte authentifié, aucun secret renvoyé) ; `POST /api/integrations/check` (admin) | JWT + RBAC existants | Configuration, dernier résultat de chaque liaison, écart instantané / Foundation | Tests d’API + parcours navigateur (Admin → Connexions Foundation) | **Fusionné, testé** |
| X-04 | Foundation `main` → instantané de Command Center (`backend/data/`) | `scripts/build_data.py` régénère `cvln-registry.json` et `governance-seed.json` depuis la baseline v2 et les documents 00, 05, 06 | — | Registre, 50 décisions, 19 risques | Job CI `foundation-integration`, étape « Snapshots match Foundation main » (`git diff --exit-code`) | **Fusionné, testé** |
| X-05 | Documents de mission → décisions et risques de Command Center | `POST /api/governance/import` (admin) depuis `governance-seed.json` | Admin | Décisions, risques par `ref` | `test_import_mission_governance_is_idempotent` | **Fusionné, testé** |
| X-07 | Registre → vue « Architecture » de Command Center | Chaque synchronisation remplace le miroir en lecture seule des 41 relations (`registry_relations`) ; `GET /api/registry/architecture` | Tout compte authentifié (lecture) ; synchronisation admin | Arborescence des 32 composants, statut d’implémentation et d’architecture, relations `GOVERNS` / `SUPERVISES` / `DEPENDS_ON` / `PROVIDES`, projets rattachés | `test_architecture_mirrors_the_registry` (racine unique Foundation, Command Center sous Intelligence OS, `SUPERVISES` vers le groupe) ; parcours navigateur | **Fusionné, testé** |
| X-08 | Synchronisation automatique Command Center ← Foundation | Au démarrage puis toutes les `FOUNDATION_SYNC_INTERVAL` secondes (3600 par défaut, `0` = désactivée), dès que `FOUNDATION_API_URL` est renseignée : registre puis prospects | Processus serveur (`system:scheduler`), aucun compte humain | Comme X-01 et X-02 ; résultat consigné et affiché | `test_scheduler_syncs_without_anyone_clicking` ; base vide remplie seule au démarrage (32 entités) | **Fusionné, testé** ; volet registre **opérationnel** si la synchronisation observée (EV-P6-30) est celle du planificateur — déclencheur non établi ; volet prospects `UNKNOWN` |
| X-06 | Navigateur → Command Center | nginx sert l’interface et relaie `/api` vers le backend (même origine) | JWT ; inscription publique fermée ; documents authentifiés | — | Tests d’API (49) ; parcours Playwright | **Déployé** (`cvln-command-center` sur Render, EV-P6-26) |

**Connexions entre les autres briques (2026-10-18, survol, EV-P6-20)** — elles existent hors du périmètre testé par la mission :

| # | De → vers | Contrat | Niveau |
|---|---|---|---|
| X-09 | Academy → Command Center | `POST /api/academy/{événement}`, compte de service `events:academy` | **Présent** des deux côtés (Command Center : sur `main`) ; non testé de bout en bout |
| X-10 | Academy → FREKCORE | FREK-ID : `POST /api/v1/auth/token` puis émission du FREK-ID | Présent (code Academy) ; non testé |
| X-11 | Academy → Agent Factory | Orchestration de missions, jeton de service | Présent (code Academy) ; non testé |
| X-12 | Meta CVLN → Laurent.ia | `POST /api/briefing`, `X-API-Key` | Documenté ; non testé |
| X-13 | Laurent.ia → FREKCORE / Kiltikonet | Validation FREK-ID | Présent (variable dans le code) ; non testé |
| X-14 | Annuaire Meta CVLN → registre Foundation | Champ `registry_id` (`ENT-*`) sur chaque entrée de l’annuaire (DEC-0011) | **Présent** (branche `Metacvln-Sept2026@claude/nifty-hopper-b9n258`) ; ancrage par identifiant, sans appel réseau |
| X-15 | Academy → registre Foundation | `GET {CVLN_REGISTRY_URL}/registry/export` ; contrôle namespace, schéma 1.x, validation, présence d’`ENT-CVLN-ACADEMY` ; `GET /api/integrations/registry` (admin) | **Présent, testé** (8 tests simulés) ; branche `claude/nifty-hopper-b9n258`, non fusionnée (CI du compte bloquée) |
| X-16 | Agent Factory → registre Foundation | Même contrat ; `GET /api/cvln-registry` et `/api/cvln-registry/check` ; `registry_id` sur ses entités | **Fusionné, testé** (11 tests simulés ; `a64ccac`) |
| X-17 | Laurent.ia → registre Foundation | `CVLN_REGISTRY_BASE_URL` + `CVLN_REGISTRY_ALLOWED_HOSTS` ; `GET /api/admin/cvln-registry` (founder/admin) | **Fusionné, testé** (CI verte ; `Laurent.ia@25c68d1`, cultureconnectorg/Laurent.ia#45) |
| X-18 | FREKCORE → registre Foundation | `GET /api/v1/ecosystem/group-registry` ; `registry_id` dans `ecosystem/registry.json` | **Présent, testé** (8 tests simulés) ; branche — **CI bloquée** (compte `cultureconnectorg`), non fusionnée |
| X-19 | KORA → registre Foundation | `GET /api/cvln-registry` (admin) | **Fusionné, testé** (KORA CI verte ; `Kora-app@39adfe4`, kora2024/Kora-app#14) |
| X-20 | Kiltikonet → registre Foundation | `GET /api/kiltikonet-code/group-registry` ; annuaire de secours ancré sur `ENT-*` | **Présent, testé** (9 tests simulés) ; branche — **CI bloquée** (cultureconnectorg/Kiltikonet-Aout2026#457), non fusionnée |

| X-21 | Laurent.ia → Agent Factory : recommandation d’agents pour les demandes de type « tâche » | `POST {CVLN_AGENT_FACTORY_BASE_URL}/api/missions/orchestrate`, jeton de service généré par Laurentia (empreinte `LAURENTIA_SERVICE_TOKEN_SHA256` côté Factory), non mutant ; délai 6 s | **Déployé, identité prête (EV-P6-27), en échec tant que la Factory dort** : le réveil (Laurent.ia#55, fusionné) reçoit lui-même 502 sur l’offre gratuite. Correctif durable : Factory toujours éveillée |

| X-22 | Kiltikonet → FREKCORE : émission du FREK-ID | Badges CC2026 : `POST /api/badges/create` ; autres identités : `POST /api/v1/identity/emit` | **En échec** jusqu’ici (type `PRO` refusé, routes devinées en 404, EV-P6-27) ; correctif cultureconnectorg/Kiltikonet-Aout2026#469 |
| X-23 | Command Center → services du groupe : supervision | `GET` des adresses de santé publiques (`ECOSYSTEM_HEALTH_TARGETS`) au démarrage puis périodiquement ; panneau du tableau de bord | **Présent** (kimoune2025-a11y/Command-center#10) |
| X-24 | Agent Factory : cycles autonomes planifiés | `AUTONOMOUS_CYCLE_INTERVAL_SECONDS`, même cycle gouverné (`dry_run` par défaut, portes, escalade à Laurent) | **Présent, testé** (frekcore/CVLNAgentfactory#29) ; désactivé par défaut ; état en production au 2026-12-15 `UNKNOWN` |

**Liaisons observées en production (2026-12-15, journaux Render, EV-P6-30)** — aucune empreinte ni valeur de jeton consignée :

| # | De → vers | Contrat | Authentification / autorisation | Fréquence observée | Niveau |
|---|---|---|---|---|---|
| X-25 | Agent Factory → Command Center : indicateurs de pilotage | `POST {PILOTAGE_URL}/api/pilotage/indicators` (6 indicateurs ; lecture seule de la base de la Factory) | Compte producteur `pilotage:ingest` provisionné côté Command Center depuis une empreinte SHA-256 (jeton conservé par la Factory) | Au démarrage puis toutes les 3 h ; réponse 200 | **Opérationnel** |
| X-26 | Command Center → FMS (`fms-api-eumo`) : agrégat comptable du groupe | `GET /api/cvln/v1/accounting/aggregate/2026` (tirage) | Jeton de service côté Command Center, droit `accounting.group.read` déclaré côté FMS | Environ toutes les heures ; réponse 200 | **Opérationnel** |
| X-27 | Command Center → Agent Factory : relais d’alertes au fondateur | `POST /api/notifications/relay` (relais vers le service de notification existant de la Factory) | Identité de service Command Center, droit `notifications:relay` seul | Réponses 200 à 13:25 et 15:06 UTC ; acheminement final jusqu’au destinataire non vérifié par la mission | **Opérationnel** |
| X-28 | Agent Factory → Laurent.ia (CVL Brain) : production de livrables | `POST /api/brain/briefing` | Clé de service côté Laurent.ia (`CVL_BRAIN_API_KEY` côté Factory) | Réponse **503** `autonomous_capacity_unavailable` : mode `embedded`, aucun moteur autonome qualifié | **Déployé, en échec** (R-32) |

Les deux extrémités de X-25 à X-28 sont sur l’offre gratuite de Render (EV-P6-31) : chaque liaison dépend du réveil du service appelé (R-33).

Contrat commun (X-15 à X-20) : lecture seule et publique de `/api/registry/export`, sans identifiant ; échec explicite si l’espace de noms n’est pas `cvln`, si le schéma n’est pas 1.x, si la validation échoue ou si l’identifiant attendu manque ; rien n’est appelé au démarrage. Les 7 briques de référence (DEC-0014) parlent le même langage d’identifiants ; la liaison réelle attend le déploiement de Foundation.

Lecture : l’écosystème s’interconnecte déjà **autour de FREK-ID (identité)** et d’Agent Factory (exécution), mais **sans référentiel commun d’entités**.

Aucune connexion de Foundation vers Command Center : Command Center tire les données (sens unique), Foundation n’a besoin d’aucun accès au centre de pilotage, qui reste privé.

## 4. Raccordements absents et blocages

| Raccordement | Blocage | Détenteur | Débloque |
|---|---|---|---|
| Command Center ↔ Intelligence OS / Brain / Agent Factory / Laurentia | Aucun code ni contrat d’API pour ces composants | Laurent CŒURVOLAN (choix de construction) | Toute la couche IA |
| Déploiement de Command Center | **Fait** : `cvln-command-center.onrender.com`, `main` (EV-P6-26) ; registre synchronisé en direct depuis Foundation (EV-P6-30). Reste : disque Render éphémère pour les documents | Laurent CŒURVOLAN | — |
| Déploiement de Foundation | **Fait** : `cvln-foundation` (EV-P6-28) ; X-01 opérationnel (EV-P6-30). Reste : contact (`MONGO_URL`, `CONTACT_ADMIN_TOKEN`) non vérifié | Laurent CŒURVOLAN | X-02, X-15 à X-20 en production |
| Jeton partagé X-02 | À générer (`openssl rand -hex 32`) et à poser des deux côtés, hors Git | Laurent CŒURVOLAN | Import des prospects |
| Protection de `main` (2 dépôts) | Paramètre du propriétaire | Laurent CŒURVOLAN | R-01 |
| Structure juridique (C-04) | Pièces juridiques | Laurent CŒURVOLAN | Statuts juridiques ; ne bloque pas les raccordements techniques |
| Services toujours disponibles | 9 des 10 services du groupe sur l’offre gratuite (seul `Kiltikonet-Api` ne l’est pas, EV-P6-31) : mise en veille après 15 min ; X-21 échoue au premier appel, X-01 réussit au second essai (R-33). Correctif durable : offre payante, au moins pour Foundation et Agent Factory ; palliatif : nouvel essai, réveil (Laurent.ia#55) | Laurent CŒURVOLAN (offre Render) | X-01, X-21, X-25 à X-28 fiables |
| Moteur autonome de CVL Brain | Laurent.ia en mode `embedded` : `POST /api/brain/briefing` répond 503 (X-28, R-32) ; modes `sovereign-node` ou `controlled-endpoint` à choisir et à équiper | Laurent CŒURVOLAN (choix du moteur et de la machine) | Livrables des cycles autonomes de la Factory |
| Raccordement des autres briques au registre | Aucun client du registre hors Command Center (OBS-16) ; rôles des référentiels à arbitrer (C-20) ; registre à mettre à jour (C-22) | Laurent CŒURVOLAN (arbitrage) | Référentiel commun du groupe |

## 5. Mise en service (ordre)

1. Déployer Foundation ; poser `CONTACT_ADMIN_TOKEN`.
2. Déployer Command Center (`deploy/.env.example` → `.env`) avec `FOUNDATION_API_URL` et `FOUNDATION_CONTACT_TOKEN` ; créer l’admin (`deploy/create_admin.py`).
3. Admin → Connexions Foundation → « Contrôler les connexions » : registre, instantané et contacts doivent être « OK ».
4. Synchroniser le registre, importer la gouvernance et les prospects.

## 6. Références Git

Voir `STATUS.md` §2 (mis à jour à chaque intégration).
