# ABYSSE

Jeu d’**exploration sous-marine en 3D** en monde ouvert, dans le navigateur. Pilote un petit sous-marin dans un océan bioluminescent d’environ 2,8 km de large (4,8 km avec la Zone morte) :
- récolte des ressources dans 9 biomes ;
- **sors du sous-marin** pour nager en scaphandre, comme dans Subnautica ;
- améliore ton engin à la station ;
- descends au fond de la **Grande Fosse** (1 200 m) jusqu’au **Cœur**.

Mais ne t’aventure jamais au-delà des limites : après le **Grand Vide** commence la **Zone morte**, territoire des **Colosses**.

HTML, CSS et JavaScript avec un **moteur WebGL écrit à la main**. Aucune bibliothèque, aucune image ni aucun son à charger : la fosse, les créatures et les sons sont générés par le code.

## Contrôles

| Action | Touche |
|---|---|
| Orienter le sous-marin | Souris (clique sur le jeu pour la capturer), ou flèches |
| Avancer / reculer | Z / S (W / S en QWERTY) |
| Glisser à gauche / droite | Q / D (A / D en QWERTY) |
| Monter / descendre | Espace / Maj |
| Projecteurs | F |
| Sonar | R |
| Atelier (à la station) · sortir du sous-marin · remonter à bord | E |
| Pause | Échap |

## Gameplay

- **Monde ouvert** avec fond marin en relief et **9 biomes** : le Lagon (sable et coraux, autour de la station), les Plaines, la Forêt Lumineuse (tiges lumineuses de 45 m), les Canyons Rouges (vallées et cheminées hydrothermales), les Champs de Cristal, la Grande Fosse, la **Forêt de Kelp** (lanières qui montent jusqu’à la surface), le **Récif aux Champignons** (champignons géants aux lamelles lumineuses) et les **Champs de Lave** (mares de lave, orgues de basalte, cheminées qui crachent des braises et un volcan au lac de lave).
- **L’Épave de l’Argonaute** : un vieux navire couché dans le sable, près du Lagon. Ses caisses ne s’ouvrent qu’à la main : il faut sortir du sous-marin.
- **Le plongeur** : appuie sur **E** pour sortir du sous-marin, qui reste garé avec une balise lumineuse. Le plongeur a sa propre réserve d’oxygène, sa santé et une lampe frontale. Il ramasse plus de ressources que le sous-marin, mais il est lent et plus fragile. Reviens près du sous-marin et appuie sur **E** pour remonter à bord.
- **Eau qui change selon la zone** : très claire au Lagon, verte dans le kelp, violette chez les champignons, rougeoyante dans la lave, presque noire dans la Fosse et le Grand Vide, et noire teintée de rouge dans la Zone morte.
- **Projecteurs** façon Subnautica : faisceau large et puissant, qui perce l’eau trouble et dessine des rayons de lumière dans l’eau sombre.
- **Le Grand Vide** : au bord du fond marin, le sol plonge d’un coup. Pendant 300 m, il n’y a plus que de l’eau noire : c’est l’avertissement avant la Zone morte.
- **La Zone morte** : au-delà du Grand Vide. Trois **Colosses fantômes** d'environ 230 m y patrouillent : translucides et bioluminescents, on voit leur colonne, leurs côtes et leurs organes briller à travers la peau. Si tu franchis la limite, ils te prennent en chasse.
- **???** : quelque chose de bien plus grand rôde dans la Zone morte : environ 2,3 km de long, dix fois un Colosse, couvert de lumières qui ondulent le long de son corps. Il ne s'intéresse pas à toi : il chasse les Colosses et les dévore. Mais si tu passes trop près de sa gueule, il t'avale sans même s'en rendre compte. Son corps est une muraille : on rebondit dessus.
- **8 ressources** liées aux biomes (corail, cristal, nodule, perle, fibre de kelp, spores lumineuses, pierre de magma, et les fragments trouvés dans les caisses de l’épave). On les récolte en passant à côté ; elles repoussent avec le temps.
- **Station** au centre du Lagon : elle recharge l’oxygène, répare la coque et stocke la cargaison. On respire aussi en remontant à la surface n’importe où. Son atelier propose 6 améliorations sur 4 niveaux : coque, oxygène, projecteurs, moteurs, sonar et **scaphandre** (profondeur, oxygène et vitesse du plongeur).
- **Autres dangers** :
  - la pression au-delà de la profondeur supportée par la coque ;
  - le manque d’oxygène ;
  - les chocs contre la roche ;
  - les **deux léviathans des Canyons**, attirés par la lumière (éteins tes projecteurs) ;
  - les **baudroies géantes** de la Grande Fosse ;
  - les **requins des kelps**, qui rôdent entre les lanières et chassent surtout les plongeurs ;
  - les **serpents de lave**, lovés près des cheminées, qui jaillissent si l’on s’approche ;
  - les **poissons-lanternes** des eaux sombres (Canyons, Champs de Cristal, Fosse) : ils ne poursuivent personne, mais leur lampe pend juste devant une gueule immense. Si tu t’approches de la lumière, ils mordent.
- **Faune** :
  - trois **baleines-récifs** de 60 m qui font lentement le tour du monde, avec tout un récif sur le dos ;
  - des **raies mantas** géantes et des **tortues géantes**, paisibles ;
  - 13 espèces de **petits poissons** en bancs selon le biome et la profondeur : sardines, poissons-clowns, chirurgiens bleus, thons, raies, lucioles des profondeurs, poissons-hachettes, anguilles rouges, hippocampes, poissons-perroquets, sporelets, poissons-braises et poissons-lunes. Les bancs s’éparpillent quand le sous-marin passe ;
  - des **méduses** lumineuses ;
  - une **pieuvre géante** dans les Canyons Rouges : inoffensive, elle crache un nuage d’encre et s’enfuit si l’on s’approche trop. Les **deux léviathans** des Canyons la craignent et fuient dès qu’elle est près d’eux : rester à côté d’elle, c’est être à l’abri.
- **Minicarte** avec les biomes, la station, les limites du Grand Vide et de la Zone morte, et les échos du sonar.
- **Sauvegarde** automatique ; en cas de naufrage, la cargaison est perdue mais les améliorations restent.

## Le moteur (`js/engine.js`)

- Couleur et lumière propre (émission) stockées dans chaque sommet.
- Projecteur du sous-marin (ou lampe frontale du plongeur) avec diffusion volumétrique dans l’eau, plus 8 lumières ponctuelles choisies parmi les plus proches (plantes, méduses, leurres, Cœur).
- Brouillard dont la couleur et la portée dépendent de la zone et de la profondeur ; les objets lumineux et les surfaces éclairées par le projecteur le percent mieux.
- Particules additives pour la neige marine et les bulles.
- Fond marin et décor découpés en tuiles de 200 m : seules celles autour du joueur sont dessinées.

## Structure

```
index.html
css/style.css
js/engine.js   moteur WebGL
js/world.js    relief du fond marin, biomes, décor, ressources, collisions, carte
js/game.js     sous-marin, plongeur, oxygène, pression, station, améliorations, prédateurs, faune, Colosses, créature secrète, sauvegarde
js/render.js   caméra, modèles, créatures, particules, lumières
js/audio.js    sons générés (Web Audio API)
js/main.js     boucle, contrôles, interface
```

## Lancer le jeu

Ouvre `index.html` dans un navigateur récent, ou publie le dépôt avec **GitHub Pages**.
