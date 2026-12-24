import { describe, expect, it } from 'vitest';
import { checkAnswer, clueContainsResponse, localMatch, normalize } from './match';

describe('normalize', () => {
  it('strips question form, articles, punctuation and accents', () => {
    expect(normalize('What is the North Pole?')).toBe('north pole');
    expect(normalize("Who's Rudolph")).toBe('rudolph');
    expect(normalize('Who are The Beatles')).toBe('beatle');
    expect(normalize('Noël')).toBe('noel');
    expect(normalize('Twelve')).toBe('12');
  });
});

describe('localMatch', () => {
  it('matches exact answers and question phrasing', () => {
    expect(localMatch('What is Rudolph?', 'Rudolph')).toBe('match');
    expect(localMatch('the grinch', 'The Grinch')).toBe('match');
  });

  it('forgives small typos', () => {
    expect(localMatch('rudolf', 'Rudolph')).toBe('match');
    expect(localMatch('its a wonderfull life', "It's a Wonderful Life")).toBe('match');
  });

  it('accepts listed alternates', () => {
    expect(localMatch('Holland', 'The Netherlands', ['Holland'])).toBe('match');
  });

  it('handles plurals and number words', () => {
    expect(localMatch('candy canes', 'Candy cane')).toBe('match');
    expect(localMatch('12', 'Twelve')).toBe('match');
  });

  it('does not match a different answer', () => {
    expect(localMatch('Frosty', 'Rudolph')).toBe('unsure');
    expect(localMatch('Blitzen', 'Vixen')).toBe('unsure');
    expect(localMatch('', 'Rudolph')).toBe('unsure');
    // Short answers get no typo allowance.
    expect(localMatch('cat', 'hat')).toBe('unsure');
  });
});

describe('checkAnswer', () => {
  it('tells exact answers from spelling slips', () => {
    expect(checkAnswer('What is the Nutcracker?', 'The Nutcracker')).toBe('exact');
    expect(checkAnswer('12', 'Twelve')).toBe('exact');
    expect(checkAnswer('christmas carol', 'A Christmas Carol')).toBe('exact');
    expect(checkAnswer('Holland', 'The Netherlands', ['Holland'])).toBe('exact');
    expect(checkAnswer('rudolf', 'Rudolph')).toBe('typo');
    expect(checkAnswer('', 'Rudolph')).toBe('no');
  });

  it('forgives harmless spelling slips', () => {
    const slips: [string, string][] = [
      ['nutcraker', 'The Nutcracker'],
      ['carribou', 'Caribou'],
      ['Germanyy', 'Germany'],
      ['Hogmany', 'Hogmanay'],
      ['Raindeer', 'Reindeer'],
      ['Gingerbred', 'Gingerbread'],
      ['Tinsle', 'Tinsel'],
      ['Krampis', 'Krampus'],
      ['Narwal', 'Narwhal'],
      ['Pointsettia', 'Poinsettia'],
      ['Wenseslas', 'Wenceslas'],
      ['gluwein', 'Glühwein'],
      ['rokefeller center', 'Rockefeller Center'],
      ['candycane', 'Candy cane'],
    ];
    for (const [given, card] of slips) expect(`${given}: ${checkAnswer(given, card)}`).toBe(`${given}: typo`);
  });

  it('never takes a different word for a typo', () => {
    const wrong: [string, string][] = [
      ['Mitten', 'Kitten'],
      ['Holly', 'Jolly'],
      ['Light', 'Night'],
      ['Glue', 'Blue'],
      ['Bold', 'Gold'],
      ['Slow', 'Snow'],
      ['Front', 'Frost'],
      ['Sheep', 'Sleep'],
      ['Bunny', 'Funny'],
      ['Poland', 'Holland'],
      ['Austria', 'Australia'],
      ['Gemini 7', 'Gemini 6'],
      ['January 6', 'January 7'],
      ['Apollo 7', 'Apollo 8'],
      ['Elvis', 'Elves'],
      ['A ball', 'A bell'],
      ['Goose', 'Geese'],
      ['25', '24'],
    ];
    for (const [given, card] of wrong) expect(`${given}: ${checkAnswer(given, card)}`).toBe(`${given}: no`);
  });
});

describe('clueContainsResponse', () => {
  it('detects giveaways', () => {
    expect(clueContainsResponse('Rudolph led the sleigh with his shiny nose', 'Rudolph')).toBe(true);
    expect(clueContainsResponse('This reindeer led the sleigh', 'Rudolph')).toBe(false);
    expect(clueContainsResponse('Kids hang these by the fireplace', 'Stockings')).toBe(false);
  });
});
