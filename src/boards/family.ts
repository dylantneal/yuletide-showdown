// Ready-made categories for a mixed-age family (kids around 10+, teens,
// parents and grandparents). Whoever reads this file knows the answers!
// Each category runs from easiest ($200) to hardest ($1,000), plus a spare.

import { cat, fin, type PoolCategory, type PoolFinal } from './pool';

// ---------------------------------------------------------------------------
// Deck the Halls
// ---------------------------------------------------------------------------

export const DECK_THE_HALLS: PoolCategory[] = [
  cat('f-specials', 'Christmas TV Specials', 'tv', [
    [
      'In “A Charlie Brown Christmas,” this blanket-carrying boy recites the Christmas story from the Gospel of Luke.',
      'Linus',
      ['Linus van Pelt'],
      'The 1965 special’s jazz score was played by the Vince Guaraldi Trio.',
    ],
    [
      'In the 1966 cartoon, the Grinch ties a single antler to the head of this loyal dog.',
      'Max',
      [],
      'The song “You’re a Mean One, Mr. Grinch” was sung by Thurl Ravenscroft, the voice of Tony the Tiger.',
    ],
    [
      'Burl Ives voices Sam, the narrator of the 1964 “Rudolph the Red-Nosed Reindeer” special, who is this kind of winter character.',
      'A snowman',
      ['Snowman'],
      'Burl Ives also sings “A Holly Jolly Christmas” in the special.',
    ],
    [
      'In the 1964 “Rudolph” special, a winged lion named King Moonracer rules an island that’s home to these.',
      'Misfit toys',
      ['The Island of Misfit Toys', 'Misfits', 'Unwanted toys'],
      'Viewers were upset the toys were never rescued, so a scene of Santa picking them up was added the next year.',
    ],
    [
      'In the 1969 special “Frosty the Snowman,” this bumbling magician wants his hat back.',
      'Professor Hinkle',
      ['Hinkle'],
      'Jimmy Durante narrated the special.',
    ],
  ], [
    'At the end of the 1966 Grinch cartoon, the Grinch’s small heart grows this many sizes in one day.',
    'Three',
    ['3'],
    'The cartoon was directed by Chuck Jones, famous for his Bugs Bunny and Road Runner shorts.',
  ]),

  cat('f-carols', 'Old-Time Carols', 'songs', [
    [
      '“Fa la la la la” fills the chorus of this carol about decorating with boughs of holly.',
      'Deck the Halls',
      ['Deck the Hall', 'Deck the Halls with Boughs of Holly'],
      'Its melody comes from “Nos Galan,” a Welsh New Year’s Eve song.',
    ],
    [
      'This carol demands figgy pudding and warns that the singers won’t go until they get some.',
      'We Wish You a Merry Christmas',
      [],
      'Figgy pudding is a steamed pudding, a close cousin of the Christmas pudding.',
    ],
    [
      'Isaac Watts published this hymn in 1719; it tells the earth to “receive her King.”',
      'Joy to the World',
      [],
      'Watts based the words on Psalm 98.',
    ],
    [
      'This carol’s king “looked out on the feast of Stephen,” which falls on December 26.',
      'Good King Wenceslas',
      ['King Wenceslas'],
      'The real Wenceslas was a 10th-century duke of Bohemia, not a king.',
    ],
    [
      'After a trip to the Holy Land, Phillips Brooks wrote this carol about a town lying “still” in “deep and dreamless sleep.”',
      'O Little Town of Bethlehem',
      ['Oh Little Town of Bethlehem', 'Little Town of Bethlehem'],
      'Brooks wrote it for the children of his church in Philadelphia.',
    ],
  ], [
    'This carol, whose title is an old word for Christmas, tells of an angel appearing to “certain poor shepherds.”',
    'The First Noel',
    ['The First Nowell', 'First Noel'],
    'British hymnbooks often spell it “The First Nowell.”',
  ]),

  cat('f-decor', 'Deck the Tree', 'decor', [
    [
      'Strands of this shiny, silvery tree decoration were first made from real silver.',
      'Tinsel',
      [],
      'Tinsel was first made in Germany in the 1600s, from thin strips of silver.',
    ],
    [
      'Tradition says two people standing under this hanging sprig should share a kiss.',
      'Mistletoe',
      [],
      'Mistletoe is a parasite: it grows on trees and takes water and nutrients from them.',
    ],
    [
      'This plant, native to Mexico, has red “petals” that are really leaves called bracts.',
      'Poinsettia',
      ['Poinsettias'],
      'It’s named for Joel Roberts Poinsett, the first U.S. minister to Mexico, who brought it north.',
    ],
    [
      'Some families hide this vegetable-shaped ornament in the tree; whoever finds it first gets an extra present.',
      'A pickle',
      ['Pickle', 'Christmas pickle', 'Gherkin', 'Cucumber'],
      'It’s often called a German tradition, but most Germans have never heard of it.',
    ],
    [
      'In 1882, Edward H. Johnson, a partner of this inventor, showed off the first Christmas tree lit with electric bulbs.',
      'Thomas Edison',
      ['Edison'],
      'Johnson’s tree had 80 red, white and blue bulbs, wired by hand.',
    ],
  ], [
    'Glassblowers in the town of Lauscha, in this country, began making glass Christmas ornaments in the 1800s.',
    'Germany',
    [],
    'Lauscha is also famous for making glass eyes, for dolls and for people.',
  ]),

  cat('f-numbers', 'Christmas by the Numbers', 'numbers', [
    [
      'Add Rudolph to the reindeer named in “A Visit from St. Nicholas,” and you get this many.',
      'Nine',
      ['9'],
      'Rudolph wasn’t in the 1823 poem; he joined the team in 1939.',
    ],
    [
      'In “The Twelve Days of Christmas,” this many lords are a-leaping.',
      'Ten',
      ['10'],
      'The partridge comes back every day, so the song’s gifts include 12 partridges.',
    ],
    [
      'Hanukkah, which often falls near Christmas, lasts this many nights.',
      'Eight',
      ['8'],
      'A Hanukkah menorah holds nine candles: one for each night, plus a helper candle called the shamash.',
    ],
    [
      'A standard Advent calendar has this many little doors, counting from December 1 to Christmas Eve.',
      '24',
      ['Twenty-four', '24th'],
      'Some of the first printed Advent calendars were made in Germany in the early 1900s.',
    ],
    [
      'In 1965, astronauts on this numbered Gemini mission played “Jingle Bells” on a harmonica in space.',
      'Gemini 6',
      ['6', 'Six', 'Gemini 6A', '6A', 'Gemini VI'],
      'It’s said to be the first song played in space; the tiny harmonica is now in the Smithsonian.',
    ],
  ], [
    'Orthodox churches that follow the old Julian calendar celebrate Christmas on this date in January.',
    'January 7',
    ['7', 'Seven', '7th', 'The 7th', 'January 7th'],
    'Russia, Serbia and Ethiopia are among the places that celebrate Christmas on January 7.',
  ]),

  cat('f-reindeer', 'Reindeer Games', 'animals', [
    [
      'Unlike most kinds of deer, both male and female reindeer grow these.',
      'Antlers',
      ['Antler'],
      'Males drop theirs in late fall, so reindeer still wearing antlers at Christmas are probably female.',
    ],
    [
      'In North America, wild reindeer are usually called this.',
      'Caribou',
      [],
      'The name is thought to come from a Mi’kmaq word.',
    ],
    [
      'These Indigenous people of northern Norway, Sweden, Finland and Russia have herded reindeer for centuries.',
      'The Sámi',
      ['Sami', 'Saami', 'Sámi people'],
      'Sámi languages have many words for reindeer, describing their age, color and antlers.',
    ],
    [
      'Reindeer eyes change color with the seasons, from gold in summer to this color in winter.',
      'Blue',
      ['Deep blue'],
      'The change helps them see in the long, dark Arctic winter.',
    ],
    [
      'This “Singing Cowboy” turned “Rudolph the Red-Nosed Reindeer” into a smash hit in 1949.',
      'Gene Autry',
      ['Autry'],
      'The song’s writer, Johnny Marks, was the brother-in-law of Rudolph’s creator, Robert L. May.',
    ],
  ], [
    'A reindeer’s nose is packed with blood vessels that do this to icy air before it reaches the lungs.',
    'Warm it up',
    ['Warm it', 'Warm', 'Warms it', 'Heat it', 'Heat it up', 'Heats it'],
    'Scientists joked in a 2012 study that this might explain Rudolph’s glowing red nose.',
  ]),

  cat('f-words', 'Holiday Words', 'words', [
    [
      'This four-letter short form of “Christmas” starts with a letter from the Greek alphabet.',
      'Xmas',
      ['X-mas'],
      'The X is the Greek letter chi, the first letter of Christ’s name in Greek.',
    ],
    [
      'This old word for the Christmas season shows up in front of “log” and “tide.”',
      'Yule',
      [],
      'It comes from Old English, and Yuletide simply means Christmastime.',
    ],
    [
      'This French word for Christmas is also a name for babies born around December 25.',
      'Noël',
      ['Noel', 'Noelle'],
      'It comes from the Latin “natalis,” meaning birth.',
    ],
    [
      'This hot spiced drink shares its name with going door to door singing; it comes from an old greeting meaning “be well.”',
      'Wassail',
      ['Wassailing'],
      'In parts of England, people still wassail apple orchards in January to bless the trees.',
    ],
    [
      'Advent comes from the Latin word “adventus,” meaning this.',
      'Coming',
      ['Arrival', 'Arriving', 'The coming', 'Coming to'],
      'Advent begins on the fourth Sunday before Christmas.',
    ],
  ], [
    'In Scotland, New Year’s Eve has its own name: this.',
    'Hogmanay',
    [],
    'The first visitor after midnight, the “first-foot,” traditionally brings gifts such as coal or shortbread.',
  ]),
];

export const DECK_THE_HALLS_FINAL: PoolFinal = fin('f-final-rockefeller', 'Famous Christmas Trees', [
  'Since the 1930s, a giant Christmas tree has towered over the ice rink at this New York City complex.',
  'Rockefeller Center',
  ['Rockefeller Plaza', '30 Rockefeller Plaza', 'Rockefeller'],
  'The first tree, in 1931, was put up by construction workers building the complex.',
]);

export const DECK_THE_HALLS_TIEBREAKER: PoolFinal = fin('f-tie-card', 'Christmas Firsts', [
  'In 1843, Henry Cole of London ordered the first commercially printed one of these, showing a family raising a toast.',
  'A Christmas card',
  ['Christmas card', 'Christmas cards', 'Card', 'Greeting card'],
  'Some people disapproved because the picture showed a child sipping wine.',
]);

// ---------------------------------------------------------------------------
// Winter Wonderland
// ---------------------------------------------------------------------------

export const WINTER_WONDERLAND: PoolCategory[] = [
  cat('f-polar', 'Polar Animals', 'animals', [
    [
      'This black-and-white bird can’t fly through the air, but it “flies” underwater; the emperor is the biggest kind.',
      'Penguin',
      ['Penguins'],
      'Emperor penguins can dive deeper than 500 meters.',
    ],
    [
      'A polar bear’s fur looks white, but the skin underneath is this color.',
      'Black',
      [],
      'Its hairs are actually see-through; they look white because they reflect light.',
    ],
    [
      'This Arctic whale’s long spiral tusk earned it the nickname “unicorn of the sea.”',
      'Narwhal',
      ['Narwhals'],
      'The tusk is really a tooth, and it can grow about 3 meters (10 feet) long.',
    ],
    [
      'This fox’s coat turns from brown in summer to white in winter, letting it vanish against the snow.',
      'Arctic fox',
      ['Arctic foxes', 'Polar fox', 'Snow fox', 'White fox'],
      'Fur on the pads of its paws works like a built-in pair of snow boots.',
    ],
    [
      'This seabird makes the longest yearly migration of any animal, from the Arctic to the Antarctic and back.',
      'Arctic tern',
      ['Tern', 'Arctic terns'],
      'Over its lifetime, one bird may fly as far as the Moon and back three times.',
    ],
  ], [
    'This big Arctic sea mammal uses its long tusks to haul itself out of the water onto the ice.',
    'Walrus',
    ['Walruses'],
    'Its scientific name, Odobenus, means “tooth-walker.”',
  ]),

  cat('f-sports', 'Winter Sports', 'winter', [
    [
      'Sliding downhill on one of these is a snow-day classic; a toboggan is one kind.',
      'A sled',
      ['Sled', 'Sledge', 'Sledding', 'Sleigh'],
      'In the film “Citizen Kane,” Rosebud turns out to be the name of a sled.',
    ],
    [
      'In this ice sport, players slide heavy granite stones while teammates sweep the ice in front of them.',
      'Curling',
      [],
      'Many Olympic curling stones are cut from granite from Ailsa Craig, a tiny Scottish island.',
    ],
    [
      'In this Winter Olympic event, athletes cross-country ski and stop to shoot at targets with a rifle.',
      'Biathlon',
      [],
      'Biathletes carry their rifles on their backs for the whole race.',
    ],
    [
      'In this Olympic sport, athletes race headfirst down an icy track on a tiny sled.',
      'Skeleton',
      [],
      'In luge, athletes slide feet first instead.',
    ],
    [
      'The first Winter Olympics were held in 1924 in Chamonix, in this country.',
      'France',
      [],
      'Norway won the most medals at those first Winter Games.',
    ],
  ], [
    'This sport’s jumps include the axel, the lutz and the salchow.',
    'Figure skating',
    ['Ice skating', 'Skating'],
    'The axel is named after Axel Paulsen, a Norwegian skater who first did it in 1882.',
  ]),

  cat('f-treats', 'Holiday Treats', 'food', [
    [
      'Families build and decorate little houses out of this spiced cookie.',
      'Gingerbread',
      ['Gingerbread cookies'],
      'Queen Elizabeth I is said to have had gingerbread men made in the likeness of her guests.',
    ],
    [
      'Ruby-red and tart, this berry is made into a sauce or strung into garlands.',
      'Cranberry',
      ['Cranberries'],
      'Fresh cranberries bounce, and growers use that to sort the good ones.',
    ],
    [
      'Hot, spiced red wine sold at German Christmas markets is called this.',
      'Glühwein',
      ['Gluhwein', 'Gluehwein', 'Mulled wine'],
      'Its name means “glow wine.”',
    ],
    [
      'This tall, dome-shaped sweet bread full of candied fruit comes from Milan.',
      'Panettone',
      [],
      'Its great rival is pandoro, a star-shaped sweet bread from Verona.',
    ],
    [
      'Swedes eat this S-shaped saffron bun on St. Lucia’s Day, December 13.',
      'Lussekatt',
      ['Lussekatter', 'Lussebulle', 'Lucia bun', 'Saffron bun', 'Lucia cat'],
      'Its name means “Lucia cat”; the curled S shape is said to look like a sleeping cat.',
    ],
  ], [
    'This French Christmas cake is rolled up and frosted to look like a log.',
    'Bûche de Noël',
    ['Buche de Noel', 'Yule log', 'Yule log cake', 'Christmas log'],
    'It’s made from a thin sponge cake, rolled around a filling, with frosting combed to look like bark.',
  ]),

  cat('f-movies', 'Christmas at the Movies', 'movies', [
    [
      'Tom Hanks plays the conductor of a magical train to the North Pole in this 2004 film.',
      'The Polar Express',
      ['Polar Express'],
      'It’s based on Chris Van Allsburg’s 1985 picture book.',
    ],
    [
      'In this 1989 comedy, Clark Griswold covers his house in 25,000 twinkle lights.',
      'National Lampoon’s Christmas Vacation',
      ['Christmas Vacation'],
      'Its writer, John Hughes, also wrote “Home Alone.”',
    ],
    [
      'Kermit plays Bob Cratchit and Michael Caine plays Scrooge in this 1992 film.',
      'The Muppet Christmas Carol',
      ['Muppet Christmas Carol', 'A Muppet Christmas Carol'],
      'Gonzo plays the narrator, Charles Dickens, with Rizzo the Rat at his side.',
    ],
    [
      'This “Ghostbusters” star plays a Scrooge-like TV boss in the 1988 comedy “Scrooged.”',
      'Bill Murray',
      ['Murray'],
      'Three of his real-life brothers also appear in the film.',
    ],
    [
      'This composer wrote the songs for “The Nightmare Before Christmas” and sang Jack Skellington’s songs himself.',
      'Danny Elfman',
      ['Elfman'],
      'He also wrote the theme music for “The Simpsons.”',
    ],
  ], [
    'Tim Allen becomes Santa after putting on the fallen Santa’s suit in this 1994 comedy.',
    'The Santa Clause',
    ['Santa Clause'],
    'The title is a pun on the contract “clause” that makes him take over the job.',
  ]),

  cat('f-grumps', 'Holiday Grumps', 'characters', [
    [
      '“Bah! Humbug!” is the favorite saying of this miser, visited by three spirits.',
      'Ebenezer Scrooge',
      ['Scrooge'],
      'Today “scrooge” is a dictionary word for a stingy person.',
    ],
    [
      'The Grinch lives on a mountain high above this town.',
      'Whoville',
      ['Who-ville'],
      'His mountain is called Mount Crumpit.',
    ],
    [
      'In “It’s a Wonderful Life,” this greedy banker is the richest man in Bedford Falls.',
      'Mr. Potter',
      ['Potter', 'Henry Potter', 'Henry F. Potter'],
      'Lionel Barrymore played him, and he had also played Scrooge every year on the radio.',
    ],
    [
      'This ghost, Scrooge’s late business partner, appears wearing the chain he “forged in life.”',
      'Jacob Marley',
      ['Marley'],
      'Marley died seven years earlier, on Christmas Eve.',
    ],
    [
      'In “The Year Without a Santa Claus” (1974), these two feuding brothers control the weather.',
      'Heat Miser and Snow Miser',
      ['Snow Miser and Heat Miser', 'The Miser Brothers', 'Miser Brothers', 'Heat Miser', 'Snow Miser'],
      'Their mother is Mother Nature.',
    ],
  ], [
    'In “Home Alone,” burglars Harry and Marv call themselves this.',
    'The Wet Bandits',
    ['Wet Bandits', 'Sticky Bandits'],
    'They earned the name by leaving the water running in every house they robbed.',
  ]),

  cat('f-gifts', 'Gifts Galore', 'gifts', [
    [
      'In Britain and Canada, the day after Christmas is called this, perhaps after the boxes of gifts once given to workers.',
      'Boxing Day',
      [],
      'December 26 is also St. Stephen’s Day.',
    ],
    [
      'The Wise Men brought gold, frankincense and this fragrant resin.',
      'Myrrh',
      [],
      'Myrrh comes from the sap of small, thorny trees.',
    ],
    [
      'In 1983, shoppers scuffled in stores over these soft dolls, which came with adoption papers.',
      'Cabbage Patch Kids',
      ['Cabbage Patch Kid', 'Cabbage Patch dolls', 'Cabbage Patch'],
      'Each doll had its own name and a birth certificate.',
    ],
    [
      'In 1996, parents fought over this giggling, shaking Sesame Street toy.',
      'Tickle Me Elmo',
      ['Elmo'],
      'It was made by the toy company Tyco.',
    ],
    [
      'In O. Henry’s story “The Gift of the Magi,” Della sells this to buy her husband a watch chain.',
      'Her hair',
      ['Hair', 'Her long hair'],
      'Meanwhile Jim sells his watch to buy her a set of combs.',
    ],
  ], [
    'This owl-like talking toy, which seemed to learn English over time, was the must-have gift of 1998.',
    'Furby',
    ['Furbies'],
    'Furbies first spoke their own language, called Furbish.',
  ]),
];

export const WINTER_WONDERLAND_FINAL: PoolFinal = fin('f-final-letitsnow', 'Winter Songs', [
  'Sammy Cahn and Jule Styne wrote this snowy song during a Hollywood heat wave in July 1945.',
  'Let It Snow! Let It Snow! Let It Snow!',
  ['Let It Snow', 'Let It Snow Let It Snow'],
  'The song never actually mentions Christmas.',
]);

export const WINTER_WONDERLAND_TIEBREAKER: PoolFinal = fin('f-tie-truce', 'Christmas in History', [
  'In 1914, British and German soldiers along the Western Front stopped fighting for an unofficial ceasefire known by this name.',
  'The Christmas Truce',
  ['Christmas Truce', 'Truce', 'Christmas ceasefire'],
  'In places, soldiers sang carols and even played football between the trenches.',
]);

// ---------------------------------------------------------------------------
// Home for the Holidays
// ---------------------------------------------------------------------------

export const HOME_FOR_THE_HOLIDAYS: PoolCategory[] = [
  cat('f-pop', 'Christmas Pop Hits', 'songs', [
    [
      'Wham! released this 1984 song about giving your heart to someone who gave it away the very next day.',
      'Last Christmas',
      [],
      'It finally reached No. 1 in the U.K. on New Year’s Day 2021, 36 years after it came out.',
    ],
    [
      'Brenda Lee was just 13 when she recorded this 1958 song about a party around a decorated tree.',
      'Rockin’ Around the Christmas Tree',
      ['Rocking Around the Christmas Tree', 'Rockin Around the Christmas Tree'],
      'In 2023 it hit No. 1 in the U.S., making Brenda Lee, then 78, the oldest singer ever to top the chart.',
    ],
    [
      'Bobby Helms first recorded this 1957 rock-and-roll spin on a famous sleigh-bell song.',
      'Jingle Bell Rock',
      [],
      'Lindsay Lohan and friends perform it in the 2004 film “Mean Girls.”',
    ],
    [
      'José Feliciano’s 1970 hit wishes everyone a merry Christmas in Spanish and English.',
      'Feliz Navidad',
      [],
      'Feliciano was born in Puerto Rico.',
    ],
    [
      'Judy Garland first sang “Have Yourself a Merry Little Christmas” in this 1944 movie musical.',
      'Meet Me in St. Louis',
      ['Meet Me in Saint Louis'],
      'Frank Sinatra later asked for a cheerier line, and his version is the one most people sing today.',
    ],
  ], [
    'This rap group from Queens released “Christmas in Hollis,” named after their neighborhood, in 1987.',
    'Run-DMC',
    ['Run DMC', 'Run-D.M.C.'],
    'It first appeared on the charity album “A Very Special Christmas.”',
  ]),

  cat('f-stories', 'Christmas Stories', 'books', [
    [
      'In “A Visit from St. Nicholas,” the children were nestled all snug in these.',
      'Their beds',
      ['Beds', 'Bed'],
      'The poem was first published, without the author’s name, in 1823.',
    ],
    [
      'Tchaikovsky’s 1892 ballet tells of Clara and a toy that battles the Mouse King.',
      'The Nutcracker',
      ['Nutcracker'],
      'It’s based on an 1816 story by E.T.A. Hoffmann.',
    ],
    [
      'In “Little Women,” this March sister opens the book grumbling that Christmas won’t be Christmas without presents.',
      'Jo',
      ['Jo March', 'Josephine March', 'Josephine'],
      'Louisa May Alcott based the four sisters on her own family.',
    ],
    [
      'Hans Christian Andersen’s Little Match Girl sees her visions on the cold night of this holiday.',
      'New Year’s Eve',
      ['New Year’s', 'New Years Eve', 'New Year'],
      'Andersen also wrote “The Snow Queen,” which inspired Disney’s “Frozen.”',
    ],
    [
      'This British illustrator created “The Snowman,” a wordless 1978 picture book about a snowman who comes to life.',
      'Raymond Briggs',
      ['Briggs'],
      'The 1982 animated film adds the song “Walking in the Air.”',
    ],
  ], [
    'The famous 1897 editorial “Yes, Virginia, there is a Santa Claus” ran in this New York newspaper.',
    'The Sun',
    ['The New York Sun', 'New York Sun', 'Sun'],
    'Eight-year-old Virginia O’Hanlon had written in to ask whether Santa was real.',
  ]),

  cat('f-history', 'Christmas History', 'history', [
    [
      'Since 1923, the U.S. president has lit the National Christmas Tree near this famous Washington home.',
      'The White House',
      ['White House'],
      'Calvin Coolidge lit the very first one.',
    ],
    [
      'A misprinted phone number in a 1955 Sears ad led to the Santa-tracking tradition now run by this U.S.-Canadian military command.',
      'NORAD',
      ['CONAD', 'North American Aerospace Defense Command'],
      'Colonel Harry Shoup took the first calls from children and played along.',
    ],
    [
      'The Puritans of this New England colony banned celebrating Christmas from 1659 to 1681.',
      'Massachusetts',
      ['Massachusetts Bay', 'Massachusetts Bay Colony', 'Boston'],
      'Anyone caught celebrating could be fined five shillings.',
    ],
    [
      'On Christmas Eve 1968, the crew of this Apollo mission read from the Book of Genesis while orbiting the Moon.',
      'Apollo 8',
      ['8', 'Eight', 'Apollo VIII'],
      'The same crew took the famous “Earthrise” photo.',
    ],
    [
      'This ancient Roman festival in December, honoring the god Saturn, was full of feasting and gift-giving.',
      'Saturnalia',
      [],
      'It began on December 17 and eventually stretched to a week.',
    ],
  ], [
    'This president signed the 1870 law that made Christmas a federal holiday in the United States.',
    'Ulysses S. Grant',
    ['Grant', 'Ulysses Grant'],
    'The same law also made New Year’s Day, Independence Day and Thanksgiving federal holidays.',
  ]),

  cat('f-traditions', 'Traditions Around the World', 'world', [
    [
      'In Australia, December is summer, so many families spend Christmas Day at this kind of place.',
      'The beach',
      ['Beach', 'Seaside'],
      'Thousands of people celebrate at Sydney’s Bondi Beach on Christmas Day.',
    ],
    [
      'At Mexican Christmas parties, children take turns whacking this candy-filled container, often a star with seven points.',
      'Piñata',
      ['Pinata', 'Piñatas'],
      'The seven points are said to stand for the seven deadly sins.',
    ],
    [
      'In Austria and nearby countries, this horned, hairy creature is said to punish naughty children.',
      'Krampus',
      [],
      'Krampusnacht, Krampus Night, falls on December 5, the night before St. Nicholas Day.',
    ],
    [
      'Many Ukrainian families decorate their trees with ornaments shaped like these creatures, thanks to an old legend.',
      'Spiders',
      ['Spider', 'Spider webs', 'Spiderwebs', 'Cobwebs', 'Webs'],
      'The legend says webs spun on a poor family’s tree turned to silver and gold in the morning sun.',
    ],
    [
      'In the Philippines, this star-shaped lantern lights up homes all through the Christmas season.',
      'A parol',
      ['Parol', 'Parols'],
      'The Philippines has one of the world’s longest Christmas seasons, starting in September.',
    ],
  ], [
    'In this South American capital, many people roller-skate to early church services on Christmas mornings.',
    'Caracas',
    ['Caracas, Venezuela', 'Venezuela'],
    'Some streets close to cars so the skaters can glide safely.',
  ]),

  cat('f-places', 'Christmas Geography', 'places', [
    [
      'Rovaniemi, which bills itself as Santa’s official hometown, is in this country.',
      'Finland',
      [],
      'Its Santa Claus Village sits right on the Arctic Circle.',
    ],
    [
      'Thousands of children’s letters arrive each year at this southern Indiana town with a very jolly name.',
      'Santa Claus',
      ['Santa Claus, Indiana', 'Santa Claus Indiana'],
      'Volunteers called Santa’s Elves answer the letters.',
    ],
    [
      'Christmas Island, in the Indian Ocean, is famous for its red crab migration and belongs to this country.',
      'Australia',
      [],
      'It was named by a captain who sailed past it on Christmas Day 1643.',
    ],
    [
      'The town of North Pole, home of a year-round Santa Claus House, is in this U.S. state.',
      'Alaska',
      [],
      'Its streetlights are painted like candy canes.',
    ],
    [
      'Nicknamed “Christmas City, USA,” this Pennsylvania city was named on Christmas Eve 1741.',
      'Bethlehem',
      ['Bethlehem, Pennsylvania', 'Bethlehem PA'],
      'A giant lit star shines over the city from South Mountain.',
    ],
  ], [
    'Every December, the town of Gävle in this country builds a giant straw goat that pranksters often try to burn down.',
    'Sweden',
    [],
    'Since the first one in 1966, the goat has been burned down dozens of times.',
  ]),

  cat('f-santas', 'Santa’s Many Names', 'santa', [
    [
      'In Britain, Santa is often called by this two-word name, which goes back centuries.',
      'Father Christmas',
      [],
      'Long ago, Father Christmas stood for grown-up feasting and fun rather than presents for children.',
    ],
    [
      'Children in France wait for gifts from this man, whose name means “Father Christmas.”',
      'Père Noël',
      ['Pere Noel', 'Papa Noël', 'Papa Noel'],
      'France’s postal service has answered children’s letters to him since 1962.',
    ],
    [
      'In parts of Germany, gifts come on Christmas Eve from the “Christkind,” whose name means this.',
      'The Christ Child',
      ['Christ Child', 'Baby Jesus', 'Jesus', 'Christ'],
      'Each year, Nuremberg’s famous Christmas market is opened by a young woman dressed as the Christkind.',
    ],
    [
      'In Finland, Santa is called Joulupukki, which means “Yule” this animal.',
      'Goat',
      ['Yule goat', 'A goat'],
      'Finns say he lives on Korvatunturi, a fell in Lapland.',
    ],
    [
      'In Russia, Ded Moroz, “Grandfather Frost,” brings gifts at New Year with his granddaughter, who goes by this name.',
      'Snegurochka',
      ['The Snow Maiden', 'Snow Maiden', 'Snegurochka the Snow Maiden'],
      'Her name means “Snow Maiden.”',
    ],
  ], [
    'Santa’s red-suited, rosy-cheeked look was popularized by ads for this soft drink, starting in 1931.',
    'Coca-Cola',
    ['Coke', 'Coca Cola'],
    'Artist Haddon Sundblom painted the company’s Santa from 1931 to 1964.',
  ]),
];

export const HOME_FOR_THE_HOLIDAYS_FINAL: PoolFinal = fin('f-final-twelfthnight', 'Shakespeare', [
  'Shakespeare’s comedy about the shipwrecked twins Viola and Sebastian is named after this evening, which ends the Christmas season.',
  'Twelfth Night',
  ['Twelfth Night, or What You Will', '12th Night'],
  'Its first recorded performance was in 1602, at a London law school called the Middle Temple.',
]);

export const HOME_FOR_THE_HOLIDAYS_TIEBREAKER: PoolFinal = fin('f-tie-moore', 'Famous Poems', [
  'This New York professor was long credited with “A Visit from St. Nicholas,” though some say Henry Livingston Jr. wrote it.',
  'Clement Clarke Moore',
  ['Clement Moore', 'Clement C. Moore', 'Moore'],
  'Moore put the poem in a book of his own poems in 1844.',
]);
