// A built-in board for rehearsals and for trying the game without an API key.
// (Whoever reads this file knows the answers, so don't peek!)

import { ROUND_VALUES } from './engine/board';
import type { Board, BoardCategory, ClueContent } from './engine/types';

type Row = [clue: string, response: string, alternates: string[], funFact: string];

function category(id: string, title: string, rows: Row[], spare?: Row): BoardCategory {
  const toContent = ([clue, response, alternates, funFact]: Row): ClueContent => ({ clue, response, alternates, funFact });
  return {
    id,
    title,
    clues: rows.map((r, i) => ({ ...toContent(r), id: `${id}-${i}`, value: ROUND_VALUES[0][i] })),
    spare: spare ? toContent(spare) : undefined,
  };
}

export const PRACTICE_BOARD: Board = {
  version: 1,
  id: 'practice-board',
  title: 'Christmas Classics',
  createdAt: '2026-12-22T12:00:00.000Z',
  audience: 'family',
  rounds: [
    {
      categories: [
        category(
          'p-movies',
          'Holiday Movies',
          [
            [
              'Left behind when his family flies to Paris, Kevin McCallister booby-traps his house to stop two burglars in this 1990 comedy.',
              'Home Alone',
              [],
              'Macaulay Culkin was 10 years old when the movie came out.',
            ],
            [
              'Will Ferrell plays Buddy, a human raised by Santa’s helpers at the North Pole, in this 2003 comedy.',
              'Elf',
              [],
              'Bob Newhart plays Papa Elf, Buddy’s adoptive father.',
            ],
            [
              'George Bailey sees what Bedford Falls would be like if he had never been born in this 1946 Frank Capra classic.',
              "It's a Wonderful Life",
              [],
              'The angel who helps George is named Clarence Odbody.',
            ],
            [
              'In this 1983 film, Ralphie Parker wants a Red Ryder BB gun, though everyone warns he’ll shoot his eye out.',
              'A Christmas Story',
              [],
              'The Old Man’s famous leg lamp is his “major award.”',
            ],
            [
              'In this 1947 film, Kris Kringle stands trial in a New York courtroom to prove he really is Santa Claus.',
              'Miracle on 34th Street',
              [],
              'Edmund Gwenn won an Academy Award for playing Kris Kringle.',
            ],
          ],
          [
            'Jim Carrey played the green, Christmas-hating title character in this 2000 live-action film directed by Ron Howard.',
            'How the Grinch Stole Christmas',
            ['The Grinch', 'Dr. Seuss’ How the Grinch Stole Christmas'],
            'The film is based on a Dr. Seuss book published in 1957.',
          ],
        ),
        category('p-songs', 'Carols & Songs', [
          [
            '“Dashing through the snow, in a one-horse open sleigh” is the opening line of this song.',
            'Jingle Bells',
            [],
            'James Lord Pierpont published it in 1857 as “One Horse Open Sleigh.”',
          ],
          [
            'In “The Twelve Days of Christmas,” my true love’s first gift is this bird in a pear tree.',
            'A partridge',
            ['Partridge'],
            'Counting every repeat, the song lists 364 gifts in all.',
          ],
          [
            'Bing Crosby first sang this Irving Berlin song, about dreaming of a snowy holiday, in the 1942 film “Holiday Inn.”',
            'White Christmas',
            [],
            'Crosby’s recording is one of the best-selling singles of all time.',
          ],
          [
            'Originally written in German as “Stille Nacht,” this carol was first performed in Austria in 1818.',
            'Silent Night',
            [],
            'Franz Xaver Gruber composed the melody for a poem by Joseph Mohr.',
          ],
          [
            'Mariah Carey co-wrote this 1994 holiday hit, which first reached No. 1 on the Billboard Hot 100 twenty-five years later.',
            'All I Want for Christmas Is You',
            ['All I Want for Christmas'],
            'She co-wrote it with Walter Afanasieff.',
          ],
        ], [
          'Bob Hope and Marilyn Maxwell introduced this song about busy city sidewalks in the 1951 film “The Lemon Drop Kid.”',
          'Silver Bells',
          [],
          'Its writers first called it “Tinkle Bells,” until one of their wives pointed out the problem.',
        ]),
        category('p-world', 'Christmas Around the World', [
          [
            'Thanks to a 1974 ad campaign, many families in this Asian country eat KFC fried chicken for Christmas dinner.',
            'Japan',
            [],
            'Some families order their Christmas chicken weeks in advance.',
          ],
          [
            'Children in this European country leave out shoes for Sinterklaas, who is said to arrive by steamboat from Spain.',
            'The Netherlands',
            ['Holland'],
            'Sinterklaas’s big night is December 5, the eve of St. Nicholas Day.',
          ],
          [
            'In this country, a kindly witch named La Befana brings gifts to children on the night before Epiphany.',
            'Italy',
            [],
            'Epiphany falls on January 6.',
          ],
          [
            'Since 1947, the city of Oslo has given London a Christmas tree to stand in this famous square.',
            'Trafalgar Square',
            [],
            'The tree thanks Britain for its help to Norway during World War II.',
          ],
          [
            'In this island country, 13 mischievous Yule Lads visit children, one per night, in the days before Christmas.',
            'Iceland',
            [],
            'Naughty children may find a rotten potato in the shoe they leave on the windowsill.',
          ],
        ], [
          'In this country, Christmas Eve supper, called Wigilia, traditionally begins when the first star appears in the sky.',
          'Poland',
          [],
          'Many families set an extra place at the table for an unexpected guest.',
        ]),
        category(
          'p-santa',
          "Santa's Workshop",
          [
            [
              'Santa makes this and checks it twice to find out who’s naughty or nice.',
              'His list',
              ['A list', 'The naughty or nice list', 'The naughty list', 'The nice list'],
              '“Santa Claus Is Comin’ to Town” was first sung on the radio in 1934.',
            ],
            [
              'This red-nosed reindeer was created in 1939 for a booklet given away by the Montgomery Ward department store.',
              'Rudolph',
              ['Rudolph the Red-Nosed Reindeer'],
              'Copywriter Robert L. May created Rudolph.',
            ],
            [
              'Santa Claus gets his name from “Sinterklaas,” the Dutch name for this 4th-century bishop and saint.',
              'Saint Nicholas',
              ['St. Nicholas', 'Nicholas', 'Nicholas of Myra'],
              'He was bishop of Myra, in what is now Turkey.',
            ],
            [
              'In the 1964 TV special “Rudolph the Red-Nosed Reindeer,” Hermey the elf would rather be this than a toymaker.',
              'A dentist',
              ['Dentist'],
              'The special was made with stop-motion animation.',
            ],
            [
              'In the 1823 poem “A Visit from St. Nicholas,” Donner and this reindeer were originally named “Dunder” and “Blixem.”',
              'Blitzen',
              [],
              'The names come from Dutch words for thunder and lightning.',
            ],
          ],
          [
            'Santa’s workshop is traditionally said to be at this spot, the northernmost point on Earth.',
            'The North Pole',
            ['North Pole'],
            'Canada Post gives Santa’s address the postal code H0H 0H0.',
          ],
        ),
        category('p-eats', 'Holiday Eats', [
          [
            'Children traditionally leave out cookies and a glass of this for Santa.',
            'Milk',
            [],
            'In Britain, Santa is often left a mince pie instead.',
          ],
          [
            'This striped, hook-shaped peppermint treat is often hung on Christmas trees.',
            'A candy cane',
            ['Candy cane', 'Candy canes'],
            'Candy canes were originally plain white; the red stripes came later.',
          ],
          [
            'Made with milk, cream, sugar and whipped eggs, this rich holiday drink is often topped with nutmeg.',
            'Eggnog',
            ['Egg nog'],
            'George Washington is said to have had his own boozy eggnog recipe.',
          ],
          [
            'Traditionally made weeks ahead and set alight with brandy, this British dessert is also called plum pudding.',
            'Christmas pudding',
            ['Figgy pudding'],
            '“Stir-up Sunday,” just before Advent, is the traditional day to make it.',
          ],
          [
            'This German fruit bread dusted with powdered sugar is a specialty of Dresden, which holds a festival for it each December.',
            'Stollen',
            ['Christstollen', 'Dresden stollen'],
            'Dresden’s festival parades a giant stollen weighing several tonnes.',
          ],
        ], [
          'In “A Christmas Carol,” Scrooge sends the Cratchit family a prize one of these birds, “twice the size of Tiny Tim.”',
          'A turkey',
          ['Turkey', 'Prize turkey'],
          'Roast turkey is the centerpiece of Christmas dinner in Britain and many American homes.',
        ]),
        category('p-winter', 'Snow Business', [
          [
            'Snowflakes almost always have this many sides or arms.',
            'Six',
            ['6'],
            'The six-sided shape comes from the way water molecules link up when they freeze.',
          ],
          [
            'Frosty the Snowman came to life when children put this on his head.',
            'An old silk hat',
            ['A hat', 'A silk hat', 'A top hat', 'A magic hat'],
            'Gene Autry first recorded “Frosty the Snowman” in 1950.',
          ],
          [
            'Skiers love this light, dry kind of fresh snow, named for its fine, dusty texture.',
            'Powder',
            ['Powder snow'],
            'Powder snow has so little water in it that it won’t pack into snowballs.',
          ],
          [
            'Holiday cards aside, polar bears and penguins never meet in the wild, because nearly all penguins live in this half of the world.',
            'The Southern Hemisphere',
            ['Southern Hemisphere', 'The south', 'Southern'],
            'Only the Galápagos penguin ranges just north of the equator.',
          ],
          [
            'This two-word name for the swirl of frigid air over the Arctic became a household phrase during cold snaps in the 2010s.',
            'The polar vortex',
            ['Polar vortex'],
            'The polar vortex is always there; it makes news when it weakens and spills cold air south.',
          ],
        ], [
          'Wilson Bentley of Vermont, the first person to photograph a single snowflake, in 1885, earned this nickname.',
          'Snowflake Bentley',
          ['Snowflake', 'The Snowflake Man'],
          'He photographed more than 5,000 snowflakes and never found two alike.',
        ]),
      ],
      wagerClueIds: ['p-santa-3'],
    },
  ],
  final: {
    category: 'Christmas Books',
    clue: 'Written in about six weeks, this 1843 novella sold out its first printing of 6,000 copies by Christmas Eve.',
    response: 'A Christmas Carol',
    alternates: ['Christmas Carol'],
    funFact: 'Charles Dickens paid for the first printing himself.',
  },
  tiebreaker: {
    category: 'Christmas Trees',
    clue: 'An 1848 newspaper picture of Queen Victoria and Prince Albert beside a decorated tree helped popularize Christmas trees in this country.',
    response: 'England',
    alternates: ['Britain', 'Great Britain', 'The United Kingdom', 'UK'],
    funFact: 'Prince Albert grew up in Germany, where decorated trees were already a tradition.',
  },
};
