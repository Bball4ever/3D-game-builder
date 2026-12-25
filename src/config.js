// All game numbers live here so they're easy to tweak.
// Distances are in meters, times in seconds, speeds in m/s.

export const CONFIG = {
  tickRate: 60, // fixed simulation steps per second

  move: {
    walkSpeed: 6,
    groundAccel: 60, // m/s² toward the target velocity while grounded (also acts as friction)
    airAccel: 12, // m/s² of air control
    gravity: 25, // m/s²
    jumpHeight: 2.4, // the feet rise this high: clears 2 m boxes, not 3 m
    maxFallSpeed: 50,
    coyoteTime: 0.1, // after leaving a ledge you can still jump
    jumpBuffer: 0.1, // a jump press is remembered this long before landing
    width: 0.8, // player collision box is width × height × width
    height: 1.8,
    eyeHeight: 1.6, // above the feet
    mouseRadiansPerPixel: 0.002, // at sensitivity 1
    maxPitch: (89 * Math.PI) / 180,
    // Dash (Tab by default): a quick burst where you're looking, up and down too.
    // Looking up lifts you, like a double jump in the air (once per jump). On the
    // ground, looking down stays flat.
    dash: {
      distance: 5, // meters on flat floor (slows like frost shorten it, like they slow your walking)
      lift: 1.5, // m: the most one dash can raise you (jump + dash: over mixers, not onto a 4 m ledge)
      gapCells: 3, // for the level checker: a jump + flat air dash surely lands this many cells away (same height or lower)
      time: 0.2, // seconds the burst lasts
      cooldown: 2, // seconds until it's ready again (the shop's Dash cooldown upgrade lowers it)
      airDashes: 1, // dashes per jump (or fall); landing gives them back
      fovKick: 0.12, // radians the view widens for a moment while dashing
      puffs: 6, // small flour puffs left behind when you dash
    },
  },

  player: {
    maxHealth: 100,
    hurtFlashTime: 0.35,
  },

  level: {
    cellSize: 2, // each map character is a cellSize × cellSize square
    // Models look (Step 22 part 3a): the kitchen's textures, drawn in code once per theme.
    textureSize: 128, // px, at most
    // m of surface per texture repeat (they repeat by size, so big walls don't look stretched)
    textureRepeat: { tile: 8, wood: 4, steel: 3, speckle: 3, frost: 4 },
    wallHeight: 3.5, // the lowest walls get; taller levels get taller walls
    counterHeight: 1, // '=' jump onto it
    flourHeight: 0.7, // 'f' jump onto it
    ovenHeight: 2, // 'O' just jumpable
    shelfHeight: 2.8, // 'H' too tall to jump
    pickupRadius: 1.2, // recipe, checkpoint and exit trigger distance
    heightUnit: 2, // meters per digit in a map's heights grid: you are tiny, a counter (3) is 6 m
    maxRampSlope: 30, // degrees: the steepest ramp you or an enemy can walk up (steeper ones slide you back down)
    maxStairSlope: 40, // degrees: the steepest cookbook stairs
    stairStep: 0.25, // height of one cookbook step (under stepHeight, so it's a normal step for you)
    stepHeight: 0.3, // you and enemies step up ledges this high without jumping
    climbSpeed: 3, // m/s: holding forward on a ladder climbs up at this speed (slows slow it)
    climbDownSpeed: 3, // m/s: holding back on a ladder climbs down
    ladderGrabFromBase: 0.5, // m: you grab a ladder only from the floor, with your feet at most this far above its base
    ladderSnap: 0.45, // m: grabbing puts you in the ladder's middle, this far from its face
    ladderStepOffSpeed: 4, // m/s: climbing over the top steps you off the way you face (within 90° of the ladder)
    ladderStepOffMin: 2.5, // m/s: the least of that push toward the top, so a sideways look still lands you on it
    ladderStepOffUp: 2, // m/s: plus a small hop up
    ladderJumpSpeed: 7, // m/s: jumping off a ladder throws you this fast the way you're looking (flat)
    ladderJumpUp: 3, // m/s: plus this much upward
    toasterHeight: 9, // a toaster pad launches you this high (floor to counter top)
    toasterSteer: 2.5, // cells you can steer sideways during a launch from a standing start (for the level checker)
    toasterCooldown: 0.6, // seconds before a pad can launch you again
    wallMargin: 2, // walls are this much taller than the highest point you can reach
    // Floating shelves ('layer:' blocks in a map): boards you can walk under.
    shelfThickness: 0.4, // m: how thick a shelf board is
    shelfGap: 2, // height steps (2 m each) a shelf's top must be above whatever is under it: 4 m leaves 3.6 m to walk under
  },

  // Doors ('D'): slide up when you get close, close again after you leave.
  // Enemies can't open them. Main levels use these numbers; a custom level
  // can set its own with a 'doors: open 4, close 3' line (Level Builder).
  doors: {
    openDistance: 4, // meters from you to the door's middle
    closeDelay: 3, // seconds after you're out of range (never while someone is in the doorway)
    height: 6, // meters: the doorway; a strip of wall always fills the space above it
    thickness: 0.5, // meters: the door panel
    slideTime: 0.4, // seconds to slide fully open or shut
    // Custom levels can pick within these.
    minOpenDistance: 2,
    maxOpenDistance: 10,
    minCloseDelay: 1,
    maxCloseDelay: 10,
  },
  // Secret walls ('1'-'9') and the Secret Stash ('$') behind each one.
  secrets: {
    // Every secret wall opens by walking into it, a second shot (the first only
    // shows the crack) or a Cherry Bomb popping close by; or its switch, if it has one.
    maxPerLevel: 9,
    walkPush: 0.25, // seconds of walking into a secret wall before it gives
    shotGap: 0.2, // seconds between the shot that cracks it and the one that opens it (one shotgun blast only cracks it)
    sinkTime: 0.7, // seconds for an opened wall to sink into the floor
    crackColor: [0.22, 0.15, 0.1], // the crack that shows after the first shot
    switchSize: 0.7, // meters across, the bottle-cap pressure plate
    capColor: [0.85, 0.14, 0.12], // the bottle cap's red
    // What a Secret Stash puts in its room.
    stash: { bombs: 3, ammo: 1, donuts: 5 }, // back every life (its ammo fills both guns)
    coins: 30, // once per secret, ever (main levels only)
    maxedCoins: 30, // coins instead of the free upgrade when everything is maxed
    pileRadius: 1.2, // meters: walk this close to take the coin pile or the gift
    spread: 0.5, // how far the stash's pile scatters, compared with coins popping out of an enemy
  },
  // Keys for locked doors: cookie cutters ('j' 'n' 'q' open 'J' 'N' 'Q').
  keys: {
    pickupRadius: 1.2, // meters: walk this close to pick one up
    size: 0.7, // meters across, spinning on the floor
    doorSize: 2.2, // meters across, the shape stamped on a locked door
    doorStampHeight: 2.7, // meters above the floor to the middle of that shape
    lockedNote: 4, // seconds between "Locked: find the ..." banners for the same door
    colors: {
      red: [0.92, 0.16, 0.22],
      blue: [0.2, 0.48, 0.98],
      yellow: [1, 0.8, 0.12],
    },
  },

  // Kitchen hazards. They hurt (or slow) enemies too.
  hazards: {
    burner: {
      cycle: 4, // seconds between flares of one burner
      warning: 0.75, // it glows this long before flaring
      flare: 1, // the flame lasts this long
      waveSteps: 4, // neighboring burners flare this many steps apart (a wave rolls across the stove)
      damage: 20, // once per flare, to anyone standing on it
      radius: 1, // how far from the burner's middle counts as standing on it
      flameHeight: 1.8,
    },
    oven: {
      reach: 5, // heat reaches this far from the oven door
      damagePerSecond: 12, // right at the door; falls to 0 at `reach`
      tick: 0.25, // heat damage is dealt in chunks this often
    },
    fridge: {
      minSpeed: 0.5, // share of your speed after a long time inside
      slowTime: 5, // seconds inside to get that slow
      recoverTime: 2, // seconds after leaving to get your speed back
      ceilingHeight: 5, // the fridge's own ceiling, above its floor
    },
    mixer: {
      reach: 1.8, // length of the spinning blades from the middle
      spinSpeed: 1, // turns per second
      bladeTop: 0.9, // the blades sweep from the floor up to here (jump over them)
      damage: 15,
      knockback: 8, // m/s, straight out from the mixer
      knockUp: 3, // m/s
      hitCooldown: 0.6, // seconds before the same target can be hit again
    },
    grease: {
      grip: 5, // m/s² of grip on a spill (60 on a normal floor): you keep sliding
    },
    // Freezer hazards (World 2).
    ice: {
      grip: 2, // m/s² of grip on ice (grease is 5, a normal floor 60): you slide a long way
      enemyGrip: 6, // m/s² for enemies: they speed up and turn slowly on ice
    },
    vent: {
      cycle: 4, // seconds between puffs of one vent
      warning: 0.6, // hiss and a little mist this long before the puff
      puff: 1, // the freezing puff lasts this long
      waveSteps: 4, // neighboring vents puff this many steps apart (a wave, like the burners)
      radius: 1.3, // how far from the vent's middle the puff reaches
      height: 2.5, // the puff reaches this high above the vent
      slow: 0.3, // share of speed left while slowed (you and enemies)
      slowTime: 1.5, // seconds the slow lasts after the puff touches you
    },
    icicle: {
      trigger: 3, // m: it starts shaking when you're this close (flat distance)
      shake: 0.8, // seconds of shaking before it drops
      gravity: 40, // m/s² while falling
      damage: 25, // to anyone under it when it lands
      hitRadius: 0.9, // m from the landing spot
      regrow: 10, // seconds before a new icicle hangs there again
      length: 2.6, // m
      width: 0.9, // m across at the top
    },
    cooker: {
      height: 1.6,
      health: 15, // one pistol shot blows it up
      damage: 60, // at the middle of the blast
      splashRadius: 5,
      splashMin: 0.25, // share of the damage at the edge
      chainDelay: 0.15, // seconds before a cooker caught in a blast goes off
    },
  },

  // Worlds: groups of levels, unlocked in order. The levels themselves are
  // listed in src/levels/index.js.
  worlds: [
    { name: 'The Kitchen', levels: ['level1.txt', 'level2.txt', 'level3.txt'] },
    { name: 'The Walk-in Freezer', levels: ['level4.txt', 'level5.txt', 'level6.txt'] },
    // Step 25: Santa's Toy Shop, a fully Christmas world (theme: christmas wears its skin).
    // Levels 8 and 9 come in later parts of the step.
    { name: "Santa's Toy Shop", levels: ['level7.txt'] },
  ],

  // Level themes (a map's `theme:` line). Colors are 0–1 RGB.
  themes: {
    kitchen: {
      sky: [0.98, 0.92, 0.8], // warm cream
      hemiGround: [0.5, 0.45, 0.42],
      sun: [1, 0.93, 0.8],
    },
    freezer: {
      sky: [0.82, 0.9, 0.97],
      hemiGround: [0.42, 0.48, 0.56],
      sun: [0.85, 0.93, 1],
      tiles: ['#e4eef6', '#7f9cb4'],
      // Material colors that differ from the kitchen (same names as in buildLevel).
      colors: {
        cabinet: [0.7, 0.75, 0.8], // steel wire shelving
        cabinetDoor: [0.82, 0.86, 0.9],
        handle: [0.92, 0.95, 0.98],
        stone: [0.88, 0.93, 0.97], // frosty counter tops
        backsplash: [0.8, 0.88, 0.95],
        island: [0.62, 0.68, 0.74], // freezer chests
        butcherBlock: [0.78, 0.84, 0.9],
        shelfWood: [0.66, 0.72, 0.78],
        box: [0.86, 0.9, 0.95], // frozen boxes
        wall: [0.84, 0.9, 0.95],
        wallTrim: [0.55, 0.62, 0.7],
        counter: [0.6, 0.66, 0.72],
        counterTop: [0.9, 0.94, 0.98],
        shelf: [0.6, 0.66, 0.72],
      },
      emissive: {
        ceiling: [0.55, 0.62, 0.7],
        ceilingLight: [0.85, 0.95, 1],
      },
    },
    // Step 25: Santa's Toy Shop. A night sky through the windows, warm string
    // lights, green-and-cream play-mat tiles, and red-painted wooden toy
    // shelves with gold trim and snowy tops.
    christmas: {
      sky: [0.08, 0.12, 0.28], // deep night blue
      hemiGround: [0.45, 0.32, 0.28],
      sun: [1, 0.86, 0.7], // warm lamplight
      tiles: ['#f4eee6', '#2f7d46'], // play-mat checks
      // Every piece gets a Christmas color (same names as in buildLevel).
      // The pieces whose shape says "kitchen" also get Christmas shapes there
      // (skinned: true): same sizes and colliders, so nothing plays differently.
      skinned: true,
      colors: {
        // Log-cabin walls and toy shelves.
        cabinet: [0.46, 0.27, 0.14],
        cabinetDoor: [0.55, 0.33, 0.17],
        handle: [0.95, 0.76, 0.25], // gold knobs
        stone: [0.95, 0.96, 0.98], // snowy tops
        backsplash: [0.16, 0.42, 0.26], // green wallpaper
        island: [0.2, 0.45, 0.28], // elf workbench
        butcherBlock: [0.7, 0.44, 0.22],
        shelfWood: [0.6, 0.36, 0.18],
        box: [0.2, 0.42, 0.78], // big presents
        tape: [0.95, 0.76, 0.25], // their gold ribbon
        wall: [0.5, 0.3, 0.16],
        wallTrim: [0.95, 0.76, 0.25],
        counter: [0.62, 0.14, 0.14],
        counterTop: [0.95, 0.96, 0.98],
        shelf: [0.62, 0.14, 0.14],
        jar: [0.85, 0.15, 0.18], // baubles on the shelves
        // Fireplace hearth (stove look), sled (sink look), ice blocks (fridge look).
        stoveFront: [0.6, 0.2, 0.14],
        stoveTop: [0.1, 0.08, 0.08],
        ovenFront: [0.45, 0.14, 0.1], // brick hearths under the fireplaces
        sinkMetal: [0.72, 0.18, 0.16],
        sinkBasin: [0.3, 0.18, 0.1],
        fridge: [0.78, 0.9, 1],
        // Spilled syrup (grease look).
        grease: [0.75, 0.32, 0.12],
        // Map pieces: wrapping table (=), snow pile (f), toy drum (O),
        // carousel (X), firework crate (U), toy box (H), jack-in-the-box (T),
        // toy-block stairs and a peppermint ladder.
        butter: [0.78, 0.12, 0.16],
        wrapper: [0.95, 0.76, 0.25],
        paperBag: [0.97, 0.98, 1],
        tin: [0.8, 0.12, 0.15],
        tinLabel: [0.97, 0.95, 0.9],
        mixerBody: [0.85, 0.15, 0.2],
        cooker: [0.58, 0.38, 0.2],
        cookerLid: [0.3, 0.18, 0.1],
        cereal: [0.16, 0.5, 0.28],
        cerealLogo: [0.95, 0.76, 0.25],
        toaster: [0.2, 0.35, 0.8],
        board: [0.72, 0.5, 0.3],
        spoon: [0.88, 0.14, 0.18],
        doorClosed: [0.62, 0.36, 0.16], // gingerbread doors
        ladder: [0.88, 0.14, 0.18],
        // Santa's list (the recipe): a cream scroll with green ink on a gold stand, a red bow.
        recipe: [1, 0.96, 0.82],
        recipeInk: [0.1, 0.42, 0.2],
        recipeStand: [0.95, 0.76, 0.25],
        recipeTool: [0.85, 0.12, 0.16],
        // Star lamps (checkpoints): an unlit gold star that lights up warm.
        checkpoint: [0.6, 0.5, 0.3],
        checkpointOn: [1, 0.85, 0.35],
      },
      emissive: {
        ceiling: [0.12, 0.09, 0.06], // dark wooden rafters
        ceilingLight: [1, 0.78, 0.45], // warm string lights
        toasterGlow: [1, 0.8, 0.1], // the jack-in-the-box's yellow spring slots
        ovenWindow: [0.95, 0.32, 0.05], // the hearths' fire
        recipe: [0.75, 0.68, 0.45],
        recipeInk: [0.04, 0.2, 0.08],
        recipeStand: [0.4, 0.3, 0.05],
        recipeTool: [0.35, 0.04, 0.05],
        checkpointOn: [0.95, 0.7, 0.2],
      },
      // Pickups' simple-look colors by material name: [diffuse, emissive]
      // (red stockings with green trim, gingerbread cookies, gold-hooked baubles, red presents).
      pickupColors: {
        donutMat: [[0.72, 0.42, 0.18], [0.25, 0.12, 0.04]],
        ammoMat: [[0.85, 0.12, 0.15], [0.3, 0.03, 0.05]],
        ammoLidMat: [[0.15, 0.6, 0.3], [0.04, 0.2, 0.08]],
        cherryPickupStemMat: [[0.95, 0.76, 0.25], [0.35, 0.25, 0.05]],
        giftWrapMat: [[0.85, 0.12, 0.15], [0.3, 0.04, 0.05]],
      },
      // Effect colors by look name (src/game/effectLooks.js): snow puffs,
      // pine needles, gold glitter, peppermint shots, icicle and snowflake
      // shots, snow spray, coal shells, hot cocoa and tinsel.
      fxColors: {
        flour: [0.92, 0.96, 1],
        crumb: [0.15, 0.45, 0.22],
        cream: [1, 0.86, 0.4],
        dough: [0.92, 0.2, 0.25],
        icing: [0.72, 0.9, 1],
        frosting: [0.95, 0.97, 1],
        cookie: [0.82, 0.93, 1],
        marsh: [0.14, 0.14, 0.16],
        croissant: [0.85, 0.93, 1],
        butter: [0.85, 0.93, 1],
        chili: [0.45, 0.26, 0.13],
        sprinkleBlue: [0.82, 0.84, 0.9],
        sprinkleYellow: [0.98, 0.8, 0.2],
        sprinkleGreen: [0.15, 0.65, 0.3],
        sprinklePink: [0.9, 0.12, 0.18],
      },
      // Enemies' simple look, by material name (src/game/enemies.js): Coal Lumps
      // with glowing embers, red Nutcracker Shooters, puffy Snow Puff Bombers
      // that swell red, red Toy Brick Golems with yellow studs, gold and silver
      // Sleigh Bells, Snow Angels with gold halos, Peppermint Rollers, green
      // Gift Box Knights in gold ribbon, brick Elf Workshop Chimneys, Pinecone
      // Poppers that swell green, red Ribbon Twirlers, green elves with red hats,
      // Jelly Bean Bouncers and red Christmas Crackers. Warnings keep their colors.
      enemyColors: {
        doughMat: [0.18, 0.18, 0.2],
        moldMat: [1, 0.42, 0.1],
        spitterMat: [0.78, 0.1, 0.12],
        yeastMat: [0.9, 0.94, 1],
        yeastSwell: [1, 0.3, 0.3],
        loafMat: [0.78, 0.14, 0.14],
        loafScoreMat: [0.98, 0.8, 0.15],
        sprinkleMat0: [0.98, 0.8, 0.2],
        sprinkleMat1: [0.82, 0.84, 0.9],
        sprinkleMat2: [0.85, 0.12, 0.15],
        sprinkleMat3: [0.98, 0.8, 0.2],
        sprinkleMat4: [0.82, 0.84, 0.9],
        puffMat: [0.86, 0.91, 1],
        creamMat: [1, 0.82, 0.3],
        pretzelMat: [0.88, 0.14, 0.2],
        waffleMat: [0.15, 0.55, 0.28],
        waffleDarkMat: [0.95, 0.76, 0.25],
        guardMat: [0.8, 0.12, 0.15],
        jarMat: [0.6, 0.2, 0.15],
        starterMat: [0.22, 0.2, 0.2],
        lidMat: [0.95, 0.97, 1],
        popcornMat: [0.5, 0.32, 0.16],
        popcornPuff: [0.3, 0.8, 0.35],
        cinnamonMat: [0.85, 0.1, 0.18],
        icingMat: [0.98, 0.8, 0.25],
        coneMat: [0.15, 0.55, 0.25],
        scoopMat: [0.85, 0.12, 0.15],
        scoopRingSrcMat: [0.25, 0.55, 1], // a snowball's landing ring: blue, so it shows on snow
        jellyMat: [0.2, 0.8, 0.35],
        jamMat: [0.9, 0.15, 0.2],
        fortuneMat: [0.85, 0.12, 0.18],
        cookieMat: [0.95, 0.76, 0.25],
      },
      enemyAlpha: { jarMat: 1 }, // (a brick chimney, not a glass jar)
      // Dark outlines on the pale ones, so they show on snow.
      enemyOutline: { yeastBomb: [0.1, 0.18, 0.45], creamPuff: [0.1, 0.25, 0.6] },
      // Puddles (Icing Blob trails) become hot cocoa.
      puddle: [[0.45, 0.27, 0.14], [0.2, 0.1, 0.04]],
      // The toy-block stairs (the cookbook steps elsewhere).
      books: [[0.85, 0.15, 0.18], [0.2, 0.4, 0.85], [0.98, 0.8, 0.15]],
      // Looks-only props along the walls (src/levels/decorations.js).
      decorations: true,
    },
  },
  // Step 25: Christmas props. One spot in `every` wall-side floor cells gets one,
  // at most `max` in a level. They have no colliders and stay out of walkways.
  decorations: { every: 5, max: 48, clearance: 2, scale: 1.6 }, // scale: their size (a tree is about 2.5 m)

  // Checked by `npm run check-levels`.
  // Level Builder (Settings → Level Builder).
  builder: {
    newWidth: 40, // a new level starts this many cells wide...
    newHeight: 30, // ...and this many deep, like the real levels
    newPar: 120, // seconds
    minSize: 10, // custom levels can be resized from 10×10...
    maxSize: 60, // ...up to 60×60
    checkDelay: 0.5, // seconds after you stop painting before the checks run
    undoDepth: 100, // how many changes Undo remembers
    cellPixels: 22, // starting zoom: pixels per cell
    // Floating shelves in the grid: while you edit a shelf the floor shows
    // faded under it; a corner stripe marks cells with a shelf above.
    shelfFade: 0.62, // how much the floor fades (0 none, 1 hidden)
    shelfEdge: 'rgba(191,230,255,0.55)', // outline of each shelf cell
    shelfMark: '#7fd6ff', // the corner stripe
    layerMark: '#ffb35c', // dots in the corner: another layer with no board has a thing in this cell
    ghostAlpha: 0.7, // how solid a template looks before you stamp it
    ghostEdge: '#5ce08a', // the dashed outline around a template that fits
    minZoom: 6,
    maxZoom: 60,
    enemyWarning: 100, // more enemies than this gets a yellow "might run slow" warning (never blocks anything)
    // The live 3D view next to the grid.
    preview: {
      flyerLift: 4, // m: Cream Puff markers float this high over their cell
      renderScale: 1, // 1 = full resolution; raise to draw fewer pixels (e.g. 1.5)
      minRadius: 8, // closest zoom, meters from the center
      maxRadius: 400, // farthest zoom (a 60×60 level fits)
      markerHeight: 3, // meters: the colored pillars for start, enemies and pickups
      frameDistance: 1.05, // starting zoom: 1 = the whole level just fits the view
    },
  },

  // Publish levels (Level Builder → Publish): where published levels go on
  // GitHub. Not secret. The Publisher Key is saved in the browser only.
  publish: {
    owner: 'Bball4ever',
    repo: '3D-game-builder',
    branch: 'main', // publishing here redeploys the site
    folder: 'src/levels/custom', // the only folder the game ever writes to
  },

  // Which custom levels give coins (enemy and boss drops, and the par bonus),
  // by where you started them. Zane's Levels come from the repo and can't be
  // edited in the game, so they can't be farmed; levels you build can.
  // (Secret stash coin piles and gifts stay main-levels-only.)
  customCoins: { zane: true, mine: false, sandbox: false }, // the Sandbox never pays

  // Sandbox (Step 23 part 1a): the test kitchen, src/levels/sandbox.txt.
  sandbox: {
    maxSpawn: 10, // enemies at a time from the Sandbox menu
    spawnDistance: 6, // m in front of you
    refillBombs: 3, // Refill gives you this many Cherry Bombs
  },

  levelLimits: {
    // No limits on how many of each enemy a level has; only these.
    maxDonuts: 1, // placed donuts per level
    maxBosses: 1,
    minBossPlatform: 6, // a boss platform must be at least this many cells wide and deep
    maxVents: 40, // frost vents ('V') per level
    maxIcicles: 40, // icicles ('I') per level
    maxLayers: 3, // shelves and layers with no board together ('layer:' blocks) per level
  },

  enemies: {
    sightRange: 20, // an idle enemy wakes if it can see you within this distance
    wakeDistance: 5, // ...or if you come this close, even through a wall
    sightCheckInterval: 0.2, // how often idle enemies look for you
    climbSpeed: 1.5, // m/s up a ladder (you climb at 3); no attacking while on one
    toasterWait: 0.6, // seconds a toaster pad waits before launching the next enemy
    // With no way up to you at all, enemies wait this far away sideways (m),
    // where they can see you, at least waitSpacing m apart. Crumb Spitters
    // use their own minDistance and maxDistance instead.
    waitDistance: [4, 10],
    waitSpacing: 2,
    // An enemy standing on the very edge of a floating shelf, with its middle
    // already past it, still counts as on the shelf: it looks this far (m) to
    // each side for a shelf spot within edgeStep m of its feet.
    edgeReach: 0.75,
    edgeStep: 0.6,
  },

  // Direct hits do more damage near the middle of an enemy or boss (as seen from
  // the gun) and less near its edges. Explosions use their own distance falloff.
  centerHits: {
    centerDamage: 1.25, // times the gun's damage for a hit inside the center
    edgeDamage: 0.6, // times the gun's damage for a hit right at the edge
    centerSize: 0.33, // the center is the inner third (0 = the middle, 1 = the edge); damage drops in a straight line from there to the edge
  },

  // Show stats (a Settings toggle): health bars over enemies you've hit, and damage numbers.
  stats: {
    barRange: 40, // m: bars only for enemies this close
    maxBars: 12, // most bars on screen at once (the nearest win)
    maxNumbers: 16, // most damage numbers at once (the oldest is reused)
    numberTime: 1, // seconds a number rises and fades
    numberRise: 0.8, // m it rises in that time
    numberWindow: 0.08, // seconds of hits on one enemy added up into one number (a shotgun blast is one)
    hazardWindow: 0.5, // the same for hazard damage, which ticks (a burner shows a number about twice a second)
    sightEvery: 6, // frames between checks that a bar's enemy is still in sight
  },

  hud: {
    hitMarkerTime: 0.15,
    centerMarkerTime: 0.2, // the gold marker for a center hit
    killMarkerTime: 0.3,
    damageMarkerTime: 1,
    bannerTime: 2,
    // If a mouse lock asked for by a Play button hasn't come (or failed) after this
    // many seconds, the "click to play" hint shows, so a click is never just dead.
    lockWaitTime: 1.5,
  },

  // Every gun. You fire what's in the magazine (`mag`), then reload from the
  // reserve, which takes `reloadTime` seconds. `reserve: null` means unlimited.
  // Damage, fire rate, ammo and reload speed can be upgraded (see `upgrades`).
  guns: {
    shotBuffer: 0.1, // a click this long before the gun is ready still fires
    switchTime: 0.25, // time to swap guns
    emptySwitchDelay: 0.5, // with the magazine and reserve both empty, switch to the pistol after this long
    reloadDip: 0.3, // how far the gun dips while reloading
    flashTime: 0.06,
    flashIntensity: 2.5, // brightness of the one shared muzzle flash light
    pistol: {
      name: 'Pistol',
      accuracy: { standing: 0.3, moving: 2, air: 5, perShot: 0.5, max: 2.5 },
      price: 0,
      damage: 22,
      fireInterval: 0.25, // minimum time between shots
      auto: false, // true: keeps firing while Shoot is held
      mag: 15, // shots per magazine
      reserve: null, // spare ammo (unlimited)
      reloadTime: 0.8, // seconds
      projectileSpeed: 90, // m/s: shots fly, so lead far moving targets a little
      range: 100,
      recoilKick: 0.06,
      scopeZoom: 1.5,
    },
    shotgun: {
      name: 'Sprinkle Shotgun',
      accuracy: { standing: 0, moving: 0.5, air: 1.5, perShot: 0.3, max: 1 }, // on top of its pellet spread
      price: 30,
      damage: 11, // per pellet
      pellets: 8,
      spread: (7 * Math.PI) / 180, // cone half-angle
      falloffStart: 6, // full damage up to here...
      falloffEnd: 20, // ...down to falloffMin of it by here
      falloffMin: 0.3,
      fireInterval: 0.35,
      auto: false,
      mag: 2, // shots per magazine
      reserve: 22, // spare ammo
      reloadTime: 1.4, // seconds
      projectileSpeed: 60,
      range: 40,
      recoilKick: 0.14,
      scopeZoom: 1.25,
    },
    whisk: {
      name: 'Whisk Blaster',
      accuracy: { standing: 0.4, moving: 2, air: 5, perShot: 0.15, max: 3 }, // on top of its own spray
      price: 40,
      damage: 11,
      spread: (1.5 * Math.PI) / 180,
      fireInterval: 0.08,
      auto: true,
      mag: 40, // shots per magazine
      reserve: 110, // spare ammo
      reloadTime: 1.2, // seconds
      projectileSpeed: 70,
      range: 100,
      recoilKick: 0.03,
      scopeZoom: 1.5,
    },
    baguette: {
      name: 'Baguette Launcher',
      accuracy: { standing: 0.5, moving: 2.5, air: 6, perShot: 0.5, max: 1.5 },
      price: 60,
      damage: 90, // at the center of the blast
      fireInterval: 1.2,
      auto: false,
      mag: 3, // shots per magazine
      reserve: 5, // spare ammo
      reloadTime: 1.6, // seconds
      projectileSpeed: 22,
      lifetime: 4,
      splashRadius: 4,
      splashMin: 0.25, // share of the damage at the edge of the blast
      selfDamageScale: 0.5, // your own blasts hurt you this much
      recoilKick: 0.12,
      scopeZoom: 1.5,
    },
    frosting: {
      name: 'Frosting Thrower',
      accuracy: { standing: 0.2, moving: 0.5, air: 1.5, perShot: 0.02, max: 0.6 }, // on top of its own spray
      price: 45,
      damage: 6, // per blob
      spread: (3 * Math.PI) / 180,
      fireInterval: 0.05, // 20 blobs a second
      auto: true,
      mag: 80, // shots per magazine
      reserve: 120, // spare ammo
      reloadTime: 1.2, // seconds
      projectileSpeed: 25,
      range: 10, // short: the blobs drop away after this
      slows: true, // every hit slows the enemy (see `frost`)
      recoilKick: 0.01,
      scopeZoom: 1.25,
    },
    sniper: {
      name: 'Piping Bag Sniper',
      accuracy: { standing: 0.1, scopedStill: 0, moving: 6, air: 12, perShot: 1, max: 1 },
      price: 50,
      damage: 68,
      fireInterval: 0.8,
      auto: false,
      mag: 3, // shots per magazine
      reserve: 9, // spare ammo
      reloadTime: 1.5, // seconds
      projectileSpeed: 250,
      range: 150,
      recoilKick: 0.18,
      scopeZoom: 4,
      scopeOverlay: true, // scoping hides the gun and shows a round scope
    },
    cutter: {
      name: 'Cookie Cutter Launcher',
      accuracy: { standing: 0.3, moving: 2, air: 5, perShot: 0.6, max: 2 },
      price: 70,
      damage: 45, // 2 hits for a Moldy Dough
      fireInterval: 1,
      auto: false,
      mag: 6, // shots per magazine
      reserve: 12, // spare ammo
      reloadTime: 1.0, // seconds
      projectileSpeed: 50,
      range: 90, // meters a disc can fly in total, bounces included
      lifetime: 3, // seconds before a disc breaks on its own
      bounces: 3, // off walls, floors and counters; it breaks on the first enemy
      spinSpeed: 18, // radians per second, just for looks
      recoilKick: 0.1,
      scopeZoom: 1.5,
    },
    zapper: {
      name: 'Toaster Zapper',
      accuracy: { standing: 0.3, moving: 2, air: 5, perShot: 0.4, max: 2 },
      price: 55,
      damage: 30, // the first enemy (with the usual center-hit bonus)
      jumps: 2, // then it jumps on to this many more enemies...
      jumpRange: 6, // ...the nearest one within this many meters, with a clear line from the last
      jumpShare: 0.7, // each jump does this share of the one before: 30, 21, 14.7 (no center bonus)
      lineTime: 0.12, // seconds a crackle line shows
      maxLines: 12, // crackle line pieces at once
      fireInterval: 0.5,
      auto: false,
      mag: 8,
      reserve: 24,
      reloadTime: 1.3,
      projectileSpeed: 200,
      range: 40,
      recoilKick: 0.08,
      scopeZoom: 1.5,
    },
    chili: {
      name: 'Chili Pepper Popper',
      accuracy: { standing: 0.4, moving: 2, air: 5, perShot: 0.4, max: 2 },
      price: 50,
      damage: 30, // the pepper's hit (with the center-hit bonus)
      burnTime: 3, // then it burns this long (a new hit sets it back to this; burns never stack)...
      burnDps: 52, // ...at this much a second, no center bonus (156 in all)
      burnTicks: 4, // burn damage lands this many times a second (13 each)
      bossBurnScale: 0.5, // the boss burns at half rate
      spreadEvery: 0.5, // a burn from a direct hit can light one more enemy this often...
      spreadMax: 3, // ...at most this many times...
      spreadRange: 3.5, // ...within this many meters
      spreadTime: 1.5, // a spread burn lasts this long and can't spread again (78)
      puffEvery: 0.25, // flame puffs from a burning enemy, at most this often
      fireInterval: 0.4,
      auto: false,
      mag: 6,
      reserve: 24,
      reloadTime: 1.2,
      projectileSpeed: 40,
      range: 35,
      recoilKick: 0.08,
      scopeZoom: 1.5,
    },
    croissant: {
      name: 'Croissant Boomerang',
      accuracy: { standing: 0.5, moving: 2.5, air: 6, perShot: 0, max: 0.5 },
      price: 60,
      damage: 22, // every enemy it passes through, once going out and once coming back (no center bonus)
      returns: true, // thrown and caught: no spare ammo, no reload, can't be lost
      noCenter: true, // no center-hit bonus, so no gold crosshair
      flySpeed: 26, // m/s (the Throw speed upgrade makes it faster...)
      speedStep: 0.05, // ...by this share a level (other guns' Fire rate step is upgrades.fireRateStep)
      outRange: 18, // meters out before it turns back (a wall turns it back sooner)
      rangeStep: 2, // Ammo levels 2 and 3 add this much range each
      maxCount: 2, // Ammo level 1 adds a second croissant; never more
      catchRadius: 1.2, // caught automatically this close to you
      maxFlight: 3, // seconds: still out after this, it pops back into your hand
      size: 0.35, // how wide it is when it hits things
      fireInterval: 0.3, // time between throws
      auto: false,
      mag: 1, // croissants you own
      reserve: null,
      reloadTime: 0.55, // catch time: ready again this long after it's caught (Reload shortens it)
      range: 18, // for the Stats page
      spinSpeed: 20,
      recoilKick: 0.05,
      scopeZoom: 1.5,
    },
    gumdrop: {
      name: 'Gumdrop Mine Layer',
      accuracy: { standing: 0.5, moving: 2.5, air: 6, perShot: 0.3, max: 1.5 },
      price: 65,
      lobbed: 'gumdrop', // a sticky mine, not a flying shot (see gumdrops.js)
      damage: 70, // at the middle of the blast
      splashRadius: 3,
      splashMin: 0.3, // share of the damage at the edge
      selfDamageScale: 0, // your own gumdrops never hurt you
      throwSpeed: 12, // m/s, a low lob
      lift: 0.05, // extra upward aim so a level throw arcs a little (about 5.5 m on flat ground)
      gravity: 18,
      size: 0.3,
      range: 5, // about how far a level lob goes (for the Stats page)
      armTime: 0.6, // seconds after it sticks before it's armed
      triggerRadius: 1.8, // an enemy this close (with a clear line) sets it off
      blinkTime: 0.25, // it blinks this long, then pops
      checkEvery: 0.1, // seconds between trigger checks
      maxOut: 5, // most gumdrops out at once; one more makes the oldest fizzle
      lifetime: 30, // seconds before it fizzles
      clearRadius: 3, // one going off fizzles the others this close (no stacking)
      fireInterval: 0.5,
      auto: false,
      mag: 5,
      reserve: 15,
      reloadTime: 1.5,
      recoilKick: 0.1,
      scopeZoom: 1.5,
    },
    mortar: {
      name: 'Marshmallow Mortar',
      accuracy: { standing: 0.3, moving: 2, air: 5, perShot: 0.5, max: 1.5 },
      price: 75,
      lobbed: 'mortar', // a high arc to a spot on the floor (see mortars.js)
      damage: 60, // at the middle of the blast
      splashRadius: 1.7,
      splashMin: 0.7, // (42 at the edge: still enough for a Crumb Spitter)
      selfDamageScale: 0.5, // your own shells hurt you this much
      minRange: 8, // meters, looking level
      maxRange: 30, // meters, looking up this much or more:
      maxRangePitch: 45, // degrees up
      nearRange: 5, // looking down, it lands where you aim but never closer than this
      flightTime: 1.1, // seconds in the air
      arcHeight: 5, // the top of the arc is this far above the higher end
      size: 0.32,
      ringTime: 0.4, // a landed shell's ring fades over this long
      ringEvery: 0.1, // seconds between updates of the aiming ring
      fireInterval: 2,
      auto: false,
      mag: 3,
      reserve: 6,
      reloadTime: 2,
      range: 30, // for the Stats page
      spinSpeed: 6,
      recoilKick: 0.14,
      scopeZoom: 1.5,
    },
  },

  // Frosting Thrower slow: each hit sets the timer back to `time`.
  frost: {
    slow: 0.5, // enemies move at this share of their speed while frosted
    bossSlow: 0.8, // the boss shrugs most of it off
    time: 2, // seconds after the last hit
  },

  // Scope (every gun; the zoom is each gun's `scopeZoom`).
  scope: {
    baseFov: 1.2, // radians: the normal view
    easeTime: 0.15, // seconds to zoom in or out
    center: [0, -0.12, 0.45], // where the gun model moves while scoped
  },

  // Shadows (Step 22 part 3b): only with the Shadows setting on and Graphics on Models.
  shadows: {
    mapSize: 1024, // px: one small shadow map
    refreshEvery: 2, // frames: it's redrawn every other frame
    area: 90, // m across that get shadows, around you (about 45 m each way)
    lightDistance: 60, // m the light sits back from you, along its direction
    castersEvery: 0.25, // s between refreshes of the list of things that cast (enemies, the boss, pickups)
    bias: 0.002,
    // While shadows are on, some of the sky light moves to the sun so shadows show (lit floors stay about as bright: 0.8 + 0.55 → 0.6 + 0.8).
    hemiIntensity: 0.6,
    sunIntensity: 0.8,
  },

  // Shot, splat and burst effects. Everything is pooled and capped so it stays
  // smooth on slow machines; at a cap the oldest one is reused.
  effects: {
    maxShots: 60, // shots in the air (normal play peaks around 20)
    maxSplats: 60,
    maxParticles: 80,
    splatLife: 8, // seconds before a splat starts to fade
    splatFade: 1, // seconds to shrink away
    particleLife: 0.8,
    muzzleBlend: 2, // meters over which a shot slides from the muzzle onto your aim line
    shotgunBurstBits: 14, // sprinkles flying out of a shotgun kill
    shotgunFloorSprinkles: 10, // sprinkles left on the floor around it
    blastFlour: 14, // flour puffs from a baguette blast
    blastCrumbs: 10, // crumbs from a baguette blast
  },

  // Moving accuracy. Each gun's `accuracy` (above) is in degrees: how far off the
  // middle a shot can go when standing still, walking (scaled by your speed), and
  // in the air, on a ladder or dashing; plus how much each shot adds when you fire
  // fast (`perShot`, up to `max`). The sniper scoped in and standing still uses
  // `scopedStill`. Each shot goes in a random direction inside the total spread,
  // and spray guns keep their own pattern around it.
  accuracy: {
    growTime: 0.1, // seconds for the spread to grow when you start moving or jump
    settleTime: 0.4, // seconds for it to shrink back when you stop or land, and for firing spread to fade
    bloomHold: 1.5, // firing spread only fades after a pause this many times the gun's time between shots...
    bloomHoldMax: 0.4, // ...but never more than this many seconds (so slow guns like the sniper settle between shots)
    stillSpeed: 0.2, // m/s: slower than this counts as standing still
  },

  // Shop upgrades. Each has 3 levels; prices are for level 1, 2, 3.
  upgrades: {
    gunPrices: [10, 20, 35],
    damageStep: 0.15, // +15% damage per level
    fireRateStep: 0.15, // +15% shots per second per level
    ammoStep: 0.25, // +25% reserve per level, and magazines over `smallMag` grow by this too
    smallMag: 5, // magazines this size or smaller grow by 1 round per ammo level instead
    reloadStep: 0.15, // reloads 15% faster per level
    accuracyStep: 0.15, // 15% less moving, air and firing spread per level (standing doesn't change)
    maxHealth: { step: 25, prices: [15, 30, 50] },
    moveSpeed: { step: 0.5, prices: [15, 30, 50] }, // m/s per level
    dashCooldown: { step: 0.3, prices: [15, 30, 50] }, // seconds off the Dash cooldown per level
  },

  armor: {
    levels: [25, 50, 75, 100], // starting armor each life at armor level 1..4
    prices: [15, 30, 50, 75],
    absorb: 2 / 3, // armor takes this share of incoming damage until it runs out
  },

  // Cherry Bombs: hold the Throw bomb key to wind up, let go to throw.
  bomb: {
    damage: 120, // at the middle of the blast
    splashRadius: 4.5, // meters
    splashMin: 0.25, // share of the damage at the edge
    selfDamageScale: 0.5, // your own bomb hurts you this much
    fuse: 3, // seconds from leaving your hand to the pop (landed or not)
    throwSpeed: [10, 21], // m/s for a quick tap .. a full wind-up
    holdTime: 1, // seconds of holding for a full-power throw
    lift: 0.35, // extra upward aim so a level throw arcs
    gravity: 18,
    bounce: 0.35, // share of the falling speed kept on a bounce
    friction: 0.35, // share of the sideways speed kept on each landing
    throwWait: 0.5, // seconds between throws
    carry: 3, // most bombs you can hold
    startCount: 1, // each world starts you with at least this many
    price: 10, // coins for one bomb in the shop
    regrow: 45, // seconds until a picked-up map bomb grows back
    pickupRadius: 1.2,
    size: 0.32, // cherry diameter
  },

  ammoPickup: {
    share: 1 / 3, // adds this share of a gun's full spare ammo (the gun in hand first, else the other one)
    pickupRadius: 1.2,
    regrow: 45, // seconds until a picked-up map ammo grows back (all of it is back every life too)
  },

  // The rolling pin smack: always there, even with both guns empty.
  smack: {
    damage: 35, // every hit, no center bonus
    cooldown: 0.8, // seconds between smacks
    range: 2, // meters from your eyes
    width: 0.25, // meters: rays this far to each side of your aim also hit
    swingTime: 0.25, // seconds the swing takes (your gun can't fire meanwhile); the hit lands halfway
    upgrade: {
      damageStep: 0.15, // +15% damage per level
      speedStep: 0.15, // +15% smacks per second per level
      prices: [20, 40, 70], // coins for level 1, 2, 3
    },
  },

  moldyDough: {
    climbs: { ladders: true, toasters: true }, // which climbing it can do (ramps and stairs always)
    health: 70,
    speed: 3.5,
    size: [1.2, 1.2, 1.2], // collision box
    attackRange: 1.6, // center to center, horizontal
    attackWindup: 0.35, // delay before the first hit after reaching you
    attackCooldown: 1,
    damage: 15,
    coins: [1, 3], // min, max dropped
    donutChance: 1 / 12, // chance to also drop a healing donut
  },

  crumbSpitter: {
    climbs: { ladders: true, toasters: true }, // which climbing it can do (ramps and stairs always)
    health: 40,
    speed: 2.5,
    size: [0.9, 1.6, 0.9],
    minDistance: 9, // backs away if you're closer than this
    maxDistance: 15, // moves closer if you're farther than this
    strafeSwitchTime: 2, // how often it changes strafe direction
    fireInterval: 2,
    firstShotDelay: 1.2, // after spawning
    mouthHeight: 1.2, // where crumbs come from, above its feet
    coins: [3, 4],
  },

  // Swells up when it gets close, then pops. Shoot it and it pops where it is.
  yeastBomb: {
    climbs: { ladders: true, toasters: true }, // which climbing it can do (ramps and stairs always)
    health: 30,
    speed: 4,
    size: [1, 1, 1],
    fuseRange: 2.5, // starts swelling when you're this close (and it can see you)
    fuseTime: 1.2, // seconds from starting to swell to the pop
    swellScale: 1.6, // how big it gets just before it pops
    popDamage: 40, // at the middle of the pop
    popRadius: 4,
    popMin: 0.3, // share of the damage at the edge
    chainDelay: 0.1, // a Yeast Bomb killed by a blast pops this long after
    coins: [2, 3], // only when you kill it (not when it pops on you)
  },

  // Slow tank. Rears back, then slams you away.
  staleLoaf: {
    climbs: { ladders: true, toasters: true }, // which climbing it can do (ramps and stairs always)
    health: 250,
    speed: 2,
    size: [1.6, 1.4, 1.6],
    attackRange: 2.2,
    attackWindup: 0.8, // the rear-back warning before each slam
    attackCooldown: 2,
    damage: 35,
    knockback: 10, // m/s away from it
    knockUp: 4, // m/s up
    coins: [6, 8],
  },

  // One 'z' in a map is a swarm of `groupSize` sprinkles.
  sprinkle: {
    climbs: { ladders: true, toasters: true }, // which climbing it can do (ramps and stairs always)
    groupSize: 5,
    health: 10, // one pistol shot
    speed: 5.5, // a bit slower than you (walkSpeed 6), so you can back up and shoot
    size: [0.4, 0.4, 0.4],
    attackRange: 1,
    attackWindup: 0.3,
    attackCooldown: 1.3,
    damage: 3, // a full swarm biting at once: 5 x 3 / 1.3 = about 11.5 health/s, so 8+ s to kill you from full health
    coins: [0, 1],
  },

  // Flies: hovers above you, wobbles, then dives. Floats back up after each dive.
  creamPuff: {
    health: 35,
    speed: 4, // flying speed
    size: [1, 0.9, 1],
    hoverHeight: 4, // above your middle
    ceilingGap: 1.5, // stays this far under the kitchen ceiling
    diveRange: 3, // dives when it's within this far of you sideways...
    diveWarning: 0.5, // ...after wobbling this long
    diveSpeed: 12,
    diveTime: 1.2, // a dive gives up after this long
    diveCooldown: 2.5, // time between dives
    riseTime: 1.5, // floating back up after a dive takes at most this long
    damage: 25,
    coins: [3, 4],
  },

  // Coils up (glows orange and shakes, a stripe on the floor shows its lane),
  // then rolls straight at you until it's gone `rollDistance` or hits a wall.
  // Dizzy for a moment after: your chance to hit back.
  pretzelRoller: {
    climbs: { ladders: true, toasters: true }, // which climbing it can do (ramps and stairs always)
    health: 90,
    speed: 3, // walking
    size: [1.2, 1.1, 1.2],
    rollRange: [4, 14], // coils when it can see you this far away (m)
    coilTime: 1, // the warning: seconds from coiling to rolling
    rollSpeed: 14,
    rollDistance: 12, // the most one roll goes (m)
    damage: 25,
    knockback: 9, // m/s away along the roll
    knockUp: 3, // m/s up
    dizzyTime: 1.5, // stopped after a roll
    rollCooldown: 3, // seconds from the end of one roll to the next coil
    coins: [4, 5],
  },

  // Holds a waffle shield: shots from the front (within `shieldAngle` of where
  // it faces) only do `shieldShare` of their damage. Blasts, bombs and hazards
  // ignore it. It lifts the shield to swing (the warning), opening its front.
  waffleGuard: {
    climbs: { ladders: true, toasters: true }, // which climbing it can do (ramps and stairs always)
    health: 120,
    speed: 3,
    size: [1.2, 1.6, 1.2],
    shieldAngle: 60, // degrees each side of where it faces
    shieldShare: 0.2, // share of a front shot's damage that gets through
    attackRange: 2,
    attackWindup: 0.6, // the shield lifts this long before the swing
    attackCooldown: 1.8,
    damage: 20,
    coins: [5, 6],
  },

  // A jar that never moves. While you're within `range`, its lid rattles
  // (the warning), then it spits out an awake Moldy Dough. Its doughs drop
  // nothing, so it can't be farmed.
  sourdoughStarter: {
    health: 150,
    speed: 0,
    size: [1.4, 1.8, 1.4],
    range: 20, // m: it only makes dough while you're this close
    spawnInterval: 8, // seconds between doughs (counted while you're in range)
    rattleTime: 1.2, // the warning before each dough
    maxAlive: 3, // its doughs alive at once
    maxTotal: 8, // doughs per jar, ever (per life of the jar)
    coins: [8, 10],
  },

  // Small and quick; hops at you. Close up it puffs up and shakes (the warning),
  // then pops into a ring of hot kernels. Shot before it pops, it just bursts.
  popcornKernel: {
    climbs: { ladders: true, toasters: true }, // which climbing it can do (ramps and stairs always)
    health: 15, // one pistol shot
    speed: 5,
    size: [0.6, 0.6, 0.6],
    hopHeight: 0.35, // how high it bounces as it goes (just the look)
    popRange: 3, // starts puffing when you're this close (and it can see you)
    puffTime: 0.8, // the warning: seconds from puffing to popping
    puffScale: 1.8,
    kernels: 8, // hot kernels in the ring
    kernelDamage: 8,
    kernelSpeed: 11,
    kernelLife: 1.2, // seconds before a kernel falls apart (about 13 m)
    coins: [1, 2],
  },

  // Step 19, part 2.
  // Keeps its distance, uncurls (an icing arc on the floor shows where), then
  // whips a sticky ribbon across that arc. Jump it, or step out of the arc.
  cinnamonSwirl: {
    climbs: { ladders: true, toasters: true }, // which climbing it can do (ramps and stairs always)
    health: 70,
    speed: 3.5,
    size: [1.1, 1.3, 1.1],
    minDistance: 4, // backs away if you're closer than this
    maxDistance: 6.5, // moves closer if you're farther than this (inside its reach)
    strafeSwitchTime: 2,
    reach: 7, // m: how far the ribbon reaches (it attacks when you're this close and it can see you)
    arc: 100, // degrees: how wide the ribbon sweeps (centered on where you were when it uncurled)
    windup: 0.8, // the warning: seconds it uncurls, with the arc showing, before the whip
    whipTime: 0.25, // seconds the ribbon takes to sweep the arc (just the look; the hit is at the start)
    ribbonHeight: 0.9, // m above its feet: jump higher than this and it misses
    damage: 15,
    slow: 0.6, // share of your speed left while sticky (slows never stack: the strongest wins)
    slowTime: 1.5, // seconds; a new hit sets it back to this, it never adds up
    cooldown: 2.5,
    coins: [3, 4],
  },

  // World 2 only in the main levels. Winds up (a pink ring shows where it'll
  // land: where you stood), then lobs a scoop over cover that leaves a slippery puddle.
  iceCreamScoop: {
    climbs: { ladders: true, toasters: true },
    health: 80,
    speed: 2.5,
    size: [1.1, 1.5, 1.1],
    minDistance: 6,
    maxDistance: 16, // also how far it throws
    strafeSwitchTime: 2.5,
    windup: 1, // the warning: seconds its arm is back, ring showing, before the throw
    flightTime: 0.9, // seconds in the air (the ring stays)
    arcHeight: 4, // m the scoop rises above the higher end of its throw
    splashRadius: 1.5, // m around where it lands
    splashHeight: 1, // m: your feet have to be this close to the landing height to get hit
    damage: 15,
    cooldown: 3,
    puddleRadius: 1.5,
    puddleTime: 4, // seconds a puddle lasts
    maxPuddles: 6, // at most this many at once: the oldest goes first
    coins: [4, 5],
  },

  // Bounces at you. When it takes off, a red ring shows exactly where it'll
  // land; it squishes down there in a shockwave. Jump to dodge it.
  jellyBouncer: {
    health: 100,
    speed: 0, // it only moves by bouncing
    size: [1.3, 1.1, 1.3],
    bounceEvery: 2.5, // seconds between bounces (resting on the floor)
    hopRange: [1, 8], // m: how far one bounce goes (toward you)
    hopUp: 2, // m: it never lands higher than this above where it took off
    flightTime: 0.8, // seconds in the air: the ring shows this long
    hopHeight: 3, // m it rises above the higher end of a bounce
    shockRadius: 3, // m around where it lands
    shockHeight: 1, // m: your feet have to be this close to the landing height (and you on the ground)
    shockLadderHeight: 0.5, // m: on a ladder it still hits you if your feet are at most this far above the landing
    damage: 20,
    knockback: 8, // m/s, straight out from where it landed
    knockUp: 4, // m/s
    coins: [5, 6],
  },

  // Rolls at you and bites. At half health a gold crack glows (it can't be
  // hurt or move then), and it splits into 3 quick shards. Its coins drop when
  // the last shard dies; the shards drop nothing on their own.
  fortuneCookie: {
    climbs: { ladders: true, toasters: true },
    health: 60,
    speed: 4,
    size: [1, 0.9, 1],
    attackRange: 1.5,
    attackWindup: 0.35,
    attackCooldown: 1,
    damage: 10,
    crackTime: 0.5, // the warning: seconds the crack glows before it splits
    shards: 3,
    coins: [5, 7],
  },
  cookieShard: {
    climbs: { ladders: true, toasters: true },
    health: 10, // one pistol shot
    speed: 5.5, // a bit slower than you (walkSpeed 6), like the sprinkles
    size: [0.6, 0.5, 0.6],
    attackRange: 1.2,
    attackWindup: 0.4,
    attackCooldown: 1,
    damage: 6,
    coins: [0, 0], // the cookie's coins drop when the last shard dies
  },

  // The level 3 boss. It stays on its platform (the connected cells around 'G'
  // at the same height) and the fight starts when you step onto it.
  boss: {
    name: 'The Burnt Loaf',
    health: 1500,
    size: [4, 3, 4], // collision box
    speed: 2.5,
    keepDistance: 4, // stops walking when it's this close to you
    contactDamage: 15, // per second while you touch it...
    contactKnock: 7, // ...and it shoves you away (m/s)
    attackInterval: 2, // seconds between attacks
    coins: 40,
    pin: {
      windup: 0.5,
      speed: 14,
      damage: 20,
      radius: 0.45, // hits you if it passes this close
      lifetime: 3,
      fanAngle: 15, // degrees between the pins of a phase-2 fan
      pool: 12,
    },
    slam: {
      windup: 0.8,
      waveSpeed: 10, // m/s the ring grows
      waveRange: 16,
      waveHeight: 0.6, // jump higher than this as it passes
      waveWidth: 0.7, // how thick the ring is
      damage: 25,
      bumpUp: 6, // m/s up when it catches you
      secondWaveDelay: 0.7, // phase 2: a second ring this long after the first
    },
    summon: {
      windup: 1,
      count: 2,
      maxAlive: 4,
    },
    // At half health.
    phase2: {
      at: 0.5,
      speedScale: 1.4,
      attackInterval: 1.2,
      pins: 3,
      waves: 2,
      summonCount: 3,
      summonMaxAlive: 6,
    },
  },

  // World 2's boss ('K'). Same fight rules as The Burnt Loaf (platform,
  // phase 2 at half health, back to full health when you die).
  fruitcake: {
    name: 'The Frozen Fruitcake',
    health: 1900,
    size: [4.4, 3.2, 4.4], // collision box
    speed: 1.6, // heavy and slow
    keepDistance: 4,
    contactDamage: 15, // per second while you touch it...
    contactKnock: 7, // ...and it shoves you away (m/s)
    attackInterval: 2.2,
    coins: 50,
    // Fruit lob: icy fruit chunks thrown in an arc at where you'll be.
    // A glowing marker shows on the floor where each one will land.
    lob: {
      windup: 0.7,
      chunks: 1, // per throw (phase 2: phase2.chunks)
      flightTime: 1.2, // seconds in the air (the marker shows this long)
      lead: 0.8, // aims this share of the way to where your running takes you
      spread: 3, // m: extra chunks land around the main one
      damage: 18,
      radius: 1.8, // m: it shatters and hurts anyone this close to where it lands
      pool: 12, // most chunks in the air at once
    },
    // Frost slam: rears up while a frosty ring spreads on its platform, then
    // slams and leaves frost patches that slow you while you stand in them.
    slam: {
      windup: 1,
      patches: 6, // phase 2: phase2.patches
      range: 9, // m from the boss the patches can land
      patchRadius: 1.6,
      patchTime: 5, // seconds a patch lasts
      slow: 0.5, // share of your speed left in a patch (slows never stack: the strongest wins)
      maxPatches: 14,
    },
    // Calls a Sprinkle Swarm (at most one swarm alive at a time).
    summon: {
      windup: 1,
    },
    // At half health.
    phase2: {
      at: 0.5,
      speedScale: 1.4,
      attackInterval: 1.5,
      chunks: 3,
      patches: 9,
      slamChance: 0.5, // phase 1: 0.35
    },
    slamChance: 0.35,
    summonChance: 0.2,
  },

  // Step 22: how enemies look in the Models graphics setting (looks only:
  // hit boxes, speeds and attacks don't change).
  looks: {
    fpsEvery: 0.5, // s between updates of the Show FPS number
    hopHeight: 0.08, // m: walking enemies bounce this high...
    hopEvery: 0.9, // ...once per this many m walked
    hopSquash: 0.08, // and squash this much (8%) as they land
    squishTall: 0.75, // a hit squishes it to 75% tall...
    squishWide: 1.15, // ...and 115% wide...
    squishTime: 0.15, // ...for this long (a new hit restarts it; it never adds)
    stretchTall: 1.15, // before an attack (during its existing warning): 115% tall...
    stretchWide: 0.92, // ...92% wide...
    stretchLean: 10, // ...leaning back this many degrees
    biteTell: 0.25, // s before a Moldy Dough's or sprinkle's bite that it stretches
    splatTall: 0.2, // dying: it flattens to 20% tall...
    splatWide: 1.4, // ...and spreads to 140% wide...
    splatTime: 0.2, // ...over this long, then goes away
    maxSplats: 12, // dying models playing at once, at most (the oldest goes first)
    flash: 2.4, // a hit flash brightens a model's colors this much
    fireMotionTime: 0.15, // s a gun's fire motion plays after each shot (Models look)...
    whiskSpin: 30, // ...the Whisk's head spins this fast (radians a second)...
    frostingSqueeze: 0.15, // ...and the Frosting Thrower's bag squeezes 15% shorter
  },

  crumb: {
    speed: 8, // slower than the player, so you can strafe out of the way
    damage: 10,
    radius: 0.2,
    lifetime: 6,
    maxLive: 80, // crumbs and hot kernels flying at once, at most
  },

  coins: {
    pickupRadius: 1.2,
    spinSpeed: 3, // radians per second
    popSpeed: 3, // how hard they burst out of a dead enemy
  },

  donut: {
    heal: 25,
    pickupRadius: 1.2,
  },
};

/** Movement abilities for navigation.js (enemy pathfinding and the level checker). */
export const NAV_OPTIONS = {
  step: CONFIG.level.stepHeight,
  jumpUp: CONFIG.move.jumpHeight - 0.4, // with a little margin so the checker never asks for a perfect jump
  dashLift: CONFIG.move.dash.lift, // a dash at the top of a jump lifts you this much more
  dashCells: CONFIG.move.dash.gapCells, // a jump + flat dash lands this many cells away
  // Off a ladder: the climb ends 0.15 m over the top, a jump off rises
  // ladderJumpUp² / 2g (0.18 m), and an upward dash adds dash.lift; less the
  // usual 0.4 m margin. So top + 1.43 m.
  ladderReach: 0.15 + CONFIG.level.ladderJumpUp ** 2 / (2 * CONFIG.move.gravity) + CONFIG.move.dash.lift - 0.4,
  toasterHeight: CONFIG.level.toasterHeight,
  toasterCells: CONFIG.level.toasterSteer,
  shelfThickness: CONFIG.level.shelfThickness,
  clearance: CONFIG.move.height, // room you need over your feet to stand somewhere
  shelfGap: CONFIG.level.shelfGap * CONFIG.level.heightUnit, // m from what's under a shelf to its top
};

/** Options for parseLevel. */
export const PARSE_OPTIONS = {
  heightUnit: CONFIG.level.heightUnit,
  cellSize: CONFIG.level.cellSize,
  maxRampSlope: CONFIG.level.maxRampSlope,
  maxStairSlope: CONFIG.level.maxStairSlope,
  doorLimits: {
    open: [CONFIG.doors.minOpenDistance, CONFIG.doors.maxOpenDistance],
    close: [CONFIG.doors.minCloseDelay, CONFIG.doors.maxCloseDelay],
  },
};
