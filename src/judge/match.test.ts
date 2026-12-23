import { describe, expect, it } from 'vitest';
import { clueContainsResponse, localMatch, normalize } from './match';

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

describe('clueContainsResponse', () => {
  it('detects giveaways', () => {
    expect(clueContainsResponse('Rudolph led the sleigh with his shiny nose', 'Rudolph')).toBe(true);
    expect(clueContainsResponse('This reindeer led the sleigh', 'Rudolph')).toBe(false);
    expect(clueContainsResponse('Kids hang these by the fireplace', 'Stockings')).toBe(false);
  });
});
