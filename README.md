# ABYSSE

Jeu d’**exploration sous-marine en 3D** en monde ouvert, dans le navigateur. Pilote un petit sous-marin dans un océan bioluminescent d’environ 2 km de large (4 km avec la Zone morte) :
- récolte des ressources dans 6 biomes ;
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
| Atelier (en surface) | E |
| Pause | Échap |

## Gameplay

- **Monde ouvert** avec fond marin en relief et **6 biomes** : le Lagon (sable et coraux, autour de la station), les Plaines, la Forêt Lumineuse (tiges lumineuses de 45 m), les Canyons Rouges (vallées et cheminées hydrothermales), les Champs de Cristal et la Grande Fosse.
- **Le Grand Vide** : au bord du fond marin, le sol plonge d’un coup. Pendant 300 m, il n’y a plus que de l’eau noire : c’est l’avertissement avant la Zone morte.
- **La Zone morte** : au-delà du Grand Vide. Trois **Colosses fantômes** d'environ 230 m y patrouillent : translucides et bioluminescents, on voit leur colonne, leurs côtes et leurs organes briller à travers la peau. Si tu franchis la limite, ils te prennent en chasse.
- **???** : quelque chose de bien plus grand rôde dans la Zone morte : environ 2,3 km de long, dix fois un Colosse, couvert de lumières qui ondulent le long de son corps. Il ne s'intéresse pas à toi : il chasse les Colosses et les dévore. Mais si tu passes trop près de sa gueule, il t'avale sans même s'en rendre compte. Son corps est une muraille : on rebondit dessus.
- **4 ressources** liées aux biomes (corail, cristal, nodule, perle). On les récolte en passant à côté ; elles repoussent avec le temps.
- **Station** au centre du Lagon : elle recharge l’oxygène, répare la coque et stocke la cargaison. On respire aussi en remontant à la surface n’importe où. Son atelier propose 5 améliorations sur 4 niveaux : coque, oxygène, projecteurs, moteurs et sonar.
- **Autres dangers** :
  - la pression au-delà de la profondeur supportée par la coque ;
  - le manque d’oxygène ;
  - les chocs contre la roche ;
  - les **deux léviathans des Canyons**, attirés par la lumière (éteins tes projecteurs) ;
  - les **baudroies géantes** de la Grande Fosse ;
  - les **poissons-lanternes** des eaux sombres (Canyons, Champs de Cristal, Fosse) : ils ne poursuivent personne, mais leur lampe pend juste devant une gueule immense. Si tu t’approches de la lumière, ils mordent.
- **Faune** :
  - 8 espèces de **petits poissons** en bancs selon le biome et la profondeur : sardines, poissons-clowns, chirurgiens bleus, thons, raies, lucioles des profondeurs, poissons-hachettes et anguilles rouges. Les bancs s’éparpillent quand le sous-marin passe ;
  - des **méduses** lumineuses ;
  - une **pieuvre géante** dans les Canyons Rouges : inoffensive, elle crache un nuage d’encre et s’enfuit si l’on s’approche trop. Les **deux léviathans** des Canyons la craignent et fuient dès qu’elle est près d’eux : rester à côté d’elle, c’est être à l’abri.
- **Minicarte** avec les biomes, la station, les limites du Grand Vide et de la Zone morte, et les échos du sonar.
- **Sauvegarde** automatique ; en cas de naufrage, la cargaison est perdue mais les améliorations restent.

## Le moteur (`js/engine.js`)

- Couleur et lumière propre (émission) stockées dans chaque sommet.
- Projecteur du sous-marin, plus 8 lumières ponctuelles choisies parmi les plus proches (plantes, méduses, leurres, Cœur).
- Brouillard qui s’assombrit et se resserre avec la profondeur ; les objets lumineux le percent mieux.
- Particules additives pour la neige marine et les bulles.
- Fond marin et décor découpés en tuiles de 200 m : seules celles autour du joueur sont dessinées.

## Structure

```
index.html
css/style.css
js/engine.js   moteur WebGL
js/world.js    relief du fond marin, biomes, décor, ressources, collisions, carte
js/game.js     sous-marin, oxygène, pression, station, améliorations, prédateurs, faune, Colosses, créature secrète, sauvegarde
js/render.js   caméra, modèles, créatures, particules, lumières
js/audio.js    sons générés (Web Audio API)
js/main.js     boucle, contrôles, interface
```
