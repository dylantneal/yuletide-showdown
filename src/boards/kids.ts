// Ready-made categories for kids around 8–12, playing with grown-ups. The
// $200 clues should suit a bright 8-year-old; the $1,000 ones stretch to what
// a well-read 12-year-old knows. Whoever reads this file knows the answers!

import { cat, fin, type PoolCategory, type PoolFinal } from './pool';

// ---------------------------------------------------------------------------
// Sleigh Ride
// ---------------------------------------------------------------------------

export const SLEIGH_RIDE: PoolCategory[] = [
  cat('k-santa', 'Santa & Friends', 'santa', [
    [
      'Santa’s famous jolly laugh is these three words.',
      'Ho ho ho',
      ['Ho ho', 'Ho-ho-ho'],
      'In “A Visit from St. Nicholas,” his belly shakes when he laughs, like a bowl full of jelly.',
    ],
    [
      'Santa climbs down this to bring presents into the house.',
      'The chimney',
      ['Chimney', 'Chimneys'],
      'In homes without a chimney, some families say Santa uses a magic key.',
    ],
    [
      'A famous song says Santa sees you when you’re sleeping and knows when you’re this.',
      'Awake',
      ['Up'],
      '“Santa Claus Is Comin’ to Town” was first sung on the radio in 1934.',
    ],
    [
      'Good kids go on Santa’s nice list; kids who misbehave land on this list.',
      'The naughty list',
      ['Naughty list', 'Naughty'],
      'In Italy, naughty children may get “carbone,” a black candy that looks just like coal.',
    ],
    [
      'Santa is said to live at the North Pole, but people in Finland say he lives in this snowy region in the far north.',
      'Lapland',
      ['Finnish Lapland'],
      'In the far north of Lapland, the sun doesn’t rise at all for weeks in midwinter.',
    ],
  ], [
    'These little helpers build the toys in Santa’s workshop.',
    'Elves',
    ['Elf', 'Elfs', 'Santa’s elves'],
    'In Scandinavia, a little gnome called a tomte or nisse is said to help out at Christmas.',
  ]),

  cat('k-animals', 'Snowy Animals', 'animals', [
    [
      'This big white bear lives in the Arctic and loves to eat seals.',
      'Polar bear',
      ['Polar bears', 'Ice bear'],
      'A polar bear can smell a seal from more than a kilometer away.',
    ],
    [
      'Emperor penguin dads keep their egg warm by balancing it on these.',
      'Their feet',
      ['Feet', 'Foot', 'Toes', 'Their toes'],
      'The dads go more than two months without eating while they wait for the chick to hatch.',
    ],
    [
      'Many bears get through the winter by doing this long, deep sleep.',
      'Hibernating',
      ['Hibernate', 'Hibernation'],
      'A hibernating bear can go months without eating or drinking.',
    ],
    [
      'Harry Potter’s pet owl, Hedwig, is this kind of Arctic owl.',
      'A snowy owl',
      ['Snowy owl', 'Snow owl', 'Arctic owl'],
      'Unlike most owls, snowy owls often hunt during the day.',
    ],
    [
      'These huge, shaggy relatives of elephants, with long curved tusks, roamed the land during the Ice Age.',
      'Woolly mammoths',
      ['Mammoth', 'Mammoths', 'Woolly mammoth', 'Wooly mammoth'],
      'A small group lived on an Arctic island until about 4,000 years ago, after the pyramids were built.',
    ],
  ], [
    'This is the biggest kind of deer, with huge, flat antlers, and it lives in snowy northern forests.',
    'Moose',
    ['Elk'],
    'Moose are great swimmers and can even dive underwater to eat plants.',
  ]),

  cat('k-colors', 'Christmas Colors', 'colors', [
    [
      'Rudolph’s famous nose is this color.',
      'Red',
      ['Bright red'],
      'Rudolph’s creator almost named him Rollo or Reginald.',
    ],
    [
      'The Grinch’s fur is this color.',
      'Green',
      [],
      'In the original 1957 book, the Grinch wasn’t green; the 1966 cartoon made him green.',
    ],
    [
      'Candy canes are usually striped with red and this color.',
      'White',
      [],
      'December 26 is National Candy Cane Day in the United States.',
    ],
    [
      'One of the Wise Men’s gifts to baby Jesus was this shiny yellow metal.',
      'Gold',
      [],
      'Gold is so soft it can be hammered into sheets much thinner than a hair.',
    ],
    [
      'Hanukkah decorations are often white and this color.',
      'Blue',
      ['Light blue', 'Dark blue'],
      'The colors come from the tallit, a Jewish prayer shawl that often has blue stripes.',
    ],
  ], [
    'This “King of Rock and Roll” sang “Blue Christmas” on his first Christmas album in 1957.',
    'Elvis Presley',
    ['Elvis'],
    'The album is one of the best-selling Christmas albums ever.',
  ]),

  cat('k-movies', 'Movie Magic', 'movies', [
    [
      'Olaf, the snowman who likes warm hugs, comes from this Disney movie.',
      'Frozen',
      ['Frozen 2', 'Frozen II'],
      'Olaf is voiced by Josh Gad.',
    ],
    [
      'In the 1966 cartoon, the Grinch dresses his dog Max up as one of these animals.',
      'A reindeer',
      ['Reindeer'],
      'Poor Max gets just one antler, tied to his head with thread.',
    ],
    [
      'In “The Polar Express,” the boy chooses this as the first gift of Christmas, taken from Santa’s sleigh.',
      'A bell',
      ['Bell', 'Sleigh bell', 'Silver bell', 'A silver bell', 'Jingle bell'],
      'Only people who truly believe can hear it ring.',
    ],
    [
      'In “Home Alone,” Kevin’s whole family flies off to this city without him.',
      'Paris',
      ['Paris, France'],
      'The McCallister house in the movie is a real home near Chicago.',
    ],
    [
      'In “Elf,” Buddy travels from the North Pole to this big city to find his dad.',
      'New York City',
      ['New York', 'NYC', 'Manhattan'],
      'Buddy says elves stick to four main food groups: candy, candy canes, candy corn and syrup.',
    ],
  ], [
    'In “The Nightmare Before Christmas,” Jack Skellington is the king of this holiday’s town.',
    'Halloween',
    ['Halloween Town', 'Halloweentown'],
    'The movie took about three years to film, one tiny puppet move at a time.',
  ]),

  cat('k-rhymes', 'Rhyme Time', 'words', [
    [
      'It rhymes with “go” and falls from the sky on cold winter days.',
      'Snow',
      [],
      'The biggest snowflakes ever reported were said to be 15 inches wide, in Montana in 1887.',
    ],
    [
      'It rhymes with “light,” and it’s the time Santa flies around the world.',
      'Night',
      ['Nighttime', 'Christmas Eve night'],
      'Thanks to time zones, Christmas Eve night lasts more than a day across the whole world.',
    ],
    [
      'It rhymes with “mitten” and is a baby cat that might pounce on ribbons under the tree.',
      'Kitten',
      ['Kitty'],
      'Kittens are born with their eyes closed.',
    ],
    [
      'It rhymes with “holly” and means happy and full of fun, like Santa.',
      'Jolly',
      [],
      'Burl Ives sang “A Holly Jolly Christmas” as Sam the Snowman in the 1964 “Rudolph” TV special.',
    ],
    [
      'It rhymes with “carol” and is a big round wooden container for apple cider.',
      'Barrel',
      ['Barrels', 'Cask'],
      'People who make barrels are called coopers.',
    ],
  ], [
    'It rhymes with “merry” and is a little red fruit on a holly bush.',
    'Berry',
    ['Berries', 'Holly berry'],
    'Holly berries are bad for people to eat, but birds love them.',
  ]),

  cat('k-treats', 'Sweet Treats', 'food', [
    [
      'This warm chocolate drink is often topped with marshmallows.',
      'Hot chocolate',
      ['Hot cocoa', 'Cocoa', 'Chocolate milk'],
      'The Aztecs drank chocolate too, but theirs was bitter and spicy.',
    ],
    [
      'These squishy white treats get toasted over a campfire or float on top of cocoa.',
      'Marshmallows',
      ['Marshmallow'],
      'They were first made using the root of a plant called the marsh mallow.',
    ],
    [
      'In a famous fairy tale, this cookie with icing buttons runs away from everyone who tries to eat him.',
      'The Gingerbread Man',
      ['Gingerbread', 'Gingerbread Man', 'Gingerbread cookie'],
      'He teases them all: “Run, run, as fast as you can!”',
    ],
    [
      'This red-and-white striped candy is shaped like a shepherd’s hook.',
      'A candy cane',
      ['Candy cane', 'Candy canes'],
      'The hook makes it easy to hang on a Christmas tree.',
    ],
    [
      'In the ballet “The Nutcracker,” a fairy is named after this sweet treat.',
      'Sugar plum',
      ['Sugarplum', 'Sugar plums', 'Sugar Plum Fairy'],
      'Her dance features the celesta, an instrument that sounds like tinkling bells.',
    ],
  ], [
    'Kids often leave cookies and milk for Santa, and one of these crunchy orange vegetables for his reindeer.',
    'A carrot',
    ['Carrot', 'Carrots'],
    'Carrots weren’t always orange; long ago, most were purple or yellow.',
  ]),
];

export const SLEIGH_RIDE_FINAL: PoolFinal = fin('k-final-postcode', 'Letters to Santa', [
  'Kids in Canada can mail letters to Santa using this special postal code, which looks just like Santa’s laugh.',
  'H0H 0H0',
  ['HOH OHO', 'H0H0H0', 'HOHOHO', 'Ho ho ho'],
  'Canada Post’s volunteer elves answer letters in many languages, and even in Braille.',
]);

export const SLEIGH_RIDE_TIEBREAKER: PoolFinal = fin('k-tie-holly', 'Christmas Plants', [
  'This plant, with prickly green leaves and bright red berries, is the one we “deck the halls” with.',
  'Holly',
  ['Holly bush', 'Holly branches', 'Boughs of holly'],
  'Only female holly plants grow berries.',
]);

// ---------------------------------------------------------------------------
// North Pole Express
// ---------------------------------------------------------------------------

export const NORTH_POLE_EXPRESS: PoolCategory[] = [
  cat('k-songs', 'Sing-Along Songs', 'songs', [
    [
      'In “Jingle Bells,” we’re dashing through the snow in a one-horse open this.',
      'Sleigh',
      ['Sled', 'Sleigh ride'],
      'In 1965, “Jingle Bells” became one of the first songs ever played in space.',
    ],
    [
      'In “Rudolph the Red-Nosed Reindeer,” the other reindeer never let Rudolph join in these.',
      'Reindeer games',
      ['Games', 'Any reindeer games'],
      'The song was written by Johnny Marks, the brother-in-law of Rudolph’s creator.',
    ],
    [
      'In “Frosty the Snowman,” Frosty has a button nose and two eyes made out of this.',
      'Coal',
      ['Lumps of coal', 'Coal lumps'],
      'Frosty also has a corncob pipe.',
    ],
    [
      'This song tells of a boy who plays his drum for baby Jesus: “pa rum pum pum pum.”',
      'The Little Drummer Boy',
      ['Little Drummer Boy'],
      'Bing Crosby and David Bowie sang it together on TV in 1977.',
    ],
    [
      'On the fifth day of Christmas, my true love gave to me five of these.',
      'Golden rings',
      ['Gold rings', 'Rings', 'Five golden rings'],
      'Some people think the “rings” were once ring-necked birds, like pheasants.',
    ],
  ], [
    'In a famous carol, the little Lord Jesus has no crib for a bed, so he sleeps in this feeding box for animals.',
    'A manger',
    ['Manger'],
    'The word comes from the French “manger,” which means “to eat.”',
  ]),

  cat('k-numbers', 'Count It Up', 'numbers', [
    [
      'Christmas Day is on this date in December.',
      '25',
      ['25th', 'Twenty-five', 'December 25', 'December 25th'],
      'In many countries, the biggest celebration is on Christmas Eve, December 24.',
    ],
    [
      'A classic snowman is made from this many big snowballs.',
      'Three',
      ['3'],
      'The tallest snow-person ever, built in Maine in 2008, was a snowwoman more than 122 feet tall.',
    ],
    [
      'In “The Twelve Days of Christmas,” this many swans are a-swimming.',
      'Seven',
      ['7'],
      'Each day’s gift goes up by one, from 1 partridge to 12 drummers drumming.',
    ],
    [
      'December has this many days.',
      '31',
      ['Thirty-one', '31 days'],
      'December is named after the Latin word for ten, because it was once the tenth month.',
    ],
    [
      'In “The Twelve Days of Christmas,” the gifts repeat each day. Counting every repeat, you have this many gifts after day three.',
      'Ten',
      ['10', '10 gifts', 'Ten gifts'],
      'Counting every repeat on all twelve days, the song has 364 gifts in all.',
    ],
  ], [
    'A reindeer stands on this many legs.',
    'Four',
    ['4'],
    'Reindeer hooves spread out wide to work like snowshoes.',
  ]),

  cat('k-weather', 'Winter Weather', 'winter', [
    [
      'This pointy spike of ice hangs from roofs and drips when it melts.',
      'An icicle',
      ['Icicle', 'Icicles'],
      'Icicles grow when melting snow drips and then freezes again.',
    ],
    [
      'This is the name for a big snowstorm with very strong winds.',
      'A blizzard',
      ['Blizzard', 'Snowstorm'],
      'In the U.S., it’s only officially a blizzard if strong winds and blowing snow last for at least three hours.',
    ],
    [
      'Water freezes at 32 degrees Fahrenheit, which is this many degrees Celsius.',
      'Zero',
      ['0', '0 degrees', 'Zero degrees'],
      'Salt helps melt icy roads because it lowers the temperature at which water freezes.',
    ],
    [
      'This feathery, icy coating forms on grass and windows on cold, clear nights.',
      'Frost',
      ['Hoarfrost', 'Hoar frost'],
      'In old stories, a sprite named Jack Frost paints the patterns on the windows.',
    ],
    [
      'The coldest temperature ever measured on Earth, about −89 °C, was recorded on this continent.',
      'Antarctica',
      [],
      'It was measured at a research station called Vostok in 1983.',
    ],
  ], [
    'A deep pile of snow heaped up by the wind is called this.',
    'A snowdrift',
    ['Snowdrift', 'Drift', 'Snow drift', 'Drifts'],
    'Drifts can pile up much deeper than the snow that actually fell.',
  ]),

  cat('k-toys', 'Toys & Games', 'gifts', [
    [
      'These little plastic bricks from Denmark snap together to build almost anything.',
      'LEGO',
      ['Lego bricks', 'Legos', 'Lego'],
      'The name comes from the Danish words “leg godt,” meaning “play well.”',
    ],
    [
      'This cuddly stuffed toy is named after U.S. president Theodore Roosevelt.',
      'A teddy bear',
      ['Teddy bear', 'Teddy'],
      'In 1902, Roosevelt refused to shoot a bear on a hunting trip, and the story inspired the toy.',
    ],
    [
      'This four-sided spinning top, with a Hebrew letter on each side, is a favorite Hanukkah game.',
      'A dreidel',
      ['Dreidel', 'Dreidl', 'Sevivon'],
      'Players often win chocolate coins called gelt.',
    ],
    [
      'This metal spring toy can “walk” down the stairs all by itself.',
      'A Slinky',
      ['Slinky'],
      'An engineer came up with it in 1943 after watching a spring fall off a shelf and keep moving.',
    ],
    [
      'This twisty, colorful puzzle cube was invented by a Hungarian professor in 1974.',
      'A Rubik’s Cube',
      ['Rubik’s Cube', 'Rubiks Cube', 'Rubik Cube', 'Magic Cube'],
      'Ernő Rubik, its inventor, needed more than a month to solve it the first time.',
    ],
  ], [
    'This toy spins down and climbs back up on a string.',
    'A yo-yo',
    ['Yo-yo', 'Yoyo'],
    'In 1985, a yo-yo went to space aboard the space shuttle Discovery.',
  ]),

  cat('k-riddles', 'What Am I?', 'riddles', [
    [
      'I’m made of big balls of snow, with a carrot for a nose and coal for eyes. What am I?',
      'A snowman',
      ['Snowman', 'Snow man', 'Snowwoman', 'Snow person'],
      'People have built snowmen for hundreds of years; there are drawings of them from the Middle Ages.',
    ],
    [
      'You hang me by the fireplace on Christmas Eve, and Santa fills me with treats. What am I?',
      'A stocking',
      ['Stocking', 'Stockings', 'Christmas stocking'],
      'A legend says St. Nicholas dropped gold coins down a chimney, and they landed in stockings drying by the fire.',
    ],
    [
      'I’m a ring of evergreen branches, often with a bow, hung on the front door. What am I?',
      'A wreath',
      ['Wreath', 'Christmas wreath'],
      'An Advent wreath holds four candles, and one more is lit each Sunday before Christmas.',
    ],
    [
      'I shone in the sky and guided the Wise Men to Bethlehem. What am I?',
      'A star',
      ['Star', 'The Star of Bethlehem', 'Star of Bethlehem', 'Christmas star'],
      'Some astronomers think it may have been planets lining up very close together.',
    ],
    [
      'I look like a little wooden soldier with a big jaw, and I crack nuts. What am I?',
      'A nutcracker',
      ['Nutcracker', 'Nutcracker doll'],
      'Wooden nutcracker dolls come from Germany’s Ore Mountains.',
    ],
  ], [
    'I’m a paper tube that pops with a bang when two people pull me, and there’s a paper crown inside. What am I?',
    'A Christmas cracker',
    ['Christmas cracker', 'Cracker', 'Crackers'],
    'A London candy maker named Tom Smith invented them in the 1840s.',
  ]),

  cat('k-nativity', 'Animals of Christmas', 'animals', [
    [
      'In many Christmas stories, Mary rides to Bethlehem on this animal.',
      'A donkey',
      ['Donkey', 'Mule'],
      'The Bible doesn’t actually mention a donkey, but one appears in nearly every nativity scene.',
    ],
    [
      'The shepherds in the Christmas story were watching over these woolly animals.',
      'Sheep',
      ['Lambs', 'Lamb'],
      'A sheep’s wool keeps growing all year, so most sheep need a haircut called shearing.',
    ],
    [
      'In “The Twelve Days of Christmas,” six of these birds are a-laying.',
      'Geese',
      ['Goose'],
      'Geese fly in a V shape to save energy.',
    ],
    [
      'The Wise Men are often shown riding these humped desert animals.',
      'Camels',
      ['Camel'],
      'A camel’s hump stores fat, not water.',
    ],
    [
      'This little bird with an orange-red chest is a favorite on British Christmas cards.',
      'A robin',
      ['Robin', 'Robin redbreast', 'European robin'],
      'Victorian mail carriers wore red coats and were nicknamed “robins,” so robins began appearing on cards.',
    ],
  ], [
    'In “A Visit from St. Nicholas,” not a creature was stirring, not even this one.',
    'A mouse',
    ['Mouse', 'Mice'],
    'That poem also gave Santa’s reindeer their names.',
  ]),
];

export const NORTH_POLE_EXPRESS_FINAL: PoolFinal = fin('k-final-cindylou', 'Dr. Seuss', [
  'In “How the Grinch Stole Christmas!”, this little Who catches the Grinch taking her family’s tree.',
  'Cindy-Lou Who',
  ['Cindy Lou Who', 'Cindy-Lou', 'Cindy Lou', 'Cindy'],
  'The book says she was “not more than two.”',
]);

export const NORTH_POLE_EXPRESS_TIEBREAKER: PoolFinal = fin('k-tie-norad', 'Tracking Santa', [
  'Every Christmas Eve, this U.S.-Canadian military command tracks Santa’s sleigh and shows it online.',
  'NORAD',
  ['North American Aerospace Defense Command'],
  'It all began in 1955, when a newspaper ad printed the wrong phone number.',
]);
