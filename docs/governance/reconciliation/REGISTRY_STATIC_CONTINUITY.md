# CVLN — continuité statique du registre Foundation (lot 01)

Statut : proposition technique sur branche isolée ; ni fusion, ni déploiement.
Cadre : CVLN-GOV-RECON-001, DEC-0011 (registre canonique unique), DEC-0015
(validation avant fusion). La baseline v3 et les contrats existants ne sont pas modifiés.

## Pourquoi

Le contrat public `GET /api/registry/export` appelle simplement
`exportRegistry()` dans `lib/registry/cvlnRegistry.js` ; il ne nécessite
ni contact, ni MongoDB. La disponibilité du processus Next.js n'est donc pas
une nécessité pour **lire un instantané** du registre. Le mode statique réduit
la dépendance à un hébergeur de calcul permanent. Il ne rend pas les autres
API statiques et ne certifie pas l'état actuel d'un service.

## Génération et contrôle

Sur un checkout de confiance, avec Node 22 ou supérieur, sans installation npm :

```sh
node scripts/registry-integrity.mjs
node --test scripts/registry-static-export.test.mjs
node scripts/registry-static-export.mjs export ./registry-static
node scripts/registry-static-export.mjs verify ./registry-static
```

Le répertoire de destination doit être absent ; l'export ne remplace jamais
un dossier existant. Les commandes produisent uniquement :

- `api/registry/export` : contenu JSON exact du contrat public actuel, avec ses
  propres horodatages de génération et de validation ;
- `registry-manifest.json` : version du schéma et de la baseline, taille, hash
  SHA-256 du contenu et hash de la source canonique.

Le vérificateur contrôle le manifeste, les timestamps, l'intégrité de la
baseline existante et le contenu du snapshot contre une nouvelle lecture de
la source ; un manifeste réécrit ne suffit pas à valider un registre divergent.
Il faut un checkout de confiance pour la vérification complète. Le hash
permet la détection d'altération, pas l'authentification cryptographique d'un
émetteur. Aucun secret, contenu de contact ou donnée d'une base n'est exporté.

## Utilisation, sans serveur applicatif

Le dossier est portable ; on peut le copier dans les fichiers de l'iPhone,
lire la charge JSON hors ligne ou le publier sur un hébergement de fichiers
statiques indépendant, si ses conditions et limites gratuites le permettent.
Le serveur statique doit respecter le chemin `/api/registry/export` et servir
la réponse en JSON avec la politique CORS nécessaire au consommateur. Aucun
nouvel hébergement n'est créé dans ce lot.

Avant toute bascule : contrôler le chemin, le type MIME, CORS selon le
client, TLS, taille et hash du fichier publié, fraîcheur et correspondance à
la source attendue. Tester chaque consommateur existant avec le contrat
exact sur une configuration de test. L'export est une copie dérivée et
datée, jamais une seconde autorité ni une preuve de l'état temps réel.
La sélection de ce mode et l'affichage explicite du caractère statique
dans le consommateur sont des changements distincts à qualifier avant
toute activation. Le check live existant demeure explicite et inchangé.

## Limites et suite

- La route `/api/contact`, les écritures, l'identité, les paiements, les missions
  et les fonctions de calcul ne sont pas inclus ; leur panne ne doit pas être
  masquée par un succès fictif.
- Les autres routes publiques filtrables ne sont pas reproduites par ce lot.
- La publication doit supporter une révocation ou un remplacement versionné ;
  aucune donnée statique n'est modifiée à la main.
- Ni nouveau compte, ni plan payant, ni keep-alive, ni duplication de
  référentiels. Les offres gratuites ont des limites et ne garantissent pas
  la disponibilité illimitée.
- Lot suivant proposé : qualifier la lecture statique explicite dans un
  consommateur de référence, puis le repli en lecture seule des parcours
  publics, sans affaiblir les contrôles d'accès ou rendre fictives les écritures.

## Preuves locales (18 décembre 2026)

Base Foundation : `dd67026fc59ec252dbaf26e969160f8a00f0662f`.
Blobs sources téléchargés et comparés par hash Git (registre, baseline v3,
script d'intégrité et route API). Node 24.24.0 : intégrité 32 entités,
41 relations (31 PART_OF, 10 inférées) ; 5 tests de l'export au vert.
Un serveur de fichiers HTTP local sans Next.js ni MongoDB a servi
`/api/registry/export` : HTTP 200, 43 474 octets, JSON intact et SHA-256
conforme ; `/api/contact` : HTTP 404. Le serveur de test générique annonce
`application/octet-stream` : le type JSON devra être configuré lors d'une
publication réelle. Aucune CI distante complète, liaison client, bascule
de production ni disponibilité publique de l'artefact n'est revendiquée
par ces tests.
