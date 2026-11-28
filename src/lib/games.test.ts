import { describe, it, expect, beforeEach } from 'vitest';
import { createTestDatabase } from '../../db/test-helpers';
import { categories, publishers, games } from '../../db/schema';
import type { Database } from './db';
import {
    getAllGames,
    getAllGameIds,
    getGameById,
    rankGames,
} from './games';
import type { Game } from '../types/game';

async function seedGames(db: Database, count: number): Promise<void> {
    const [category] = await db
        .insert(categories)
        .values({ name: 'Strategy', description: 'cat' })
        .returning({ id: categories.id });
    const [publisher] = await db
        .insert(publishers)
        .values({ name: 'Pub One', description: 'pub' })
        .returning({ id: publishers.id });

    // Insert titles in reverse-alphabetical order to prove ordering is applied.
    for (let i = count; i >= 1; i--) {
        await db.insert(games).values({
            title: `Game ${String(i).padStart(2, '0')}`,
            description: `Description ${i}`,
            starRating: 4.2,
            categoryId: category.id,
            publisherId: publisher.id,
        });

    }
}

describe('games data-access helpers', () => {
    let db: Database;

    beforeEach(async () => {
        db = await createTestDatabase();
    });

    describe('rankGames', () => {
        const game = (id: number, title: string, starRating: number | null, categoryId: number): Game => ({
            id, title, starRating, description: '', publisher: null,
            category: { id: categoryId, name: `Genre ${categoryId}` },
        });
        const games = [
            game(1, 'Unrated', null, 1),
            game(2, 'Zulu', 4.5, 1),
            game(3, 'Alpha', 4.5, 2),
            game(4, 'Beta', 3.5, 1),
            game(5, 'Zero', 0, 1),
            game(6, 'Other unrated', null, 2),
        ];

        it('orders by rating, shares competition ranks, and puts unrated games last', () => {
            expect(rankGames(games).map(({ game, rank }) => [game.title, rank])).toEqual([
                ['Alpha', 1], ['Zulu', 1], ['Beta', 3], ['Zero', 4],
                ['Other unrated', null], ['Unrated', null],
            ]);
            expect(games[0].title).toBe('Unrated');
        });

        it('ranks within a genre and handles an empty selection', () => {
            expect(rankGames(games, 1).map(({ game, rank }) => [game.title, rank])).toEqual([
                ['Zulu', 1], ['Beta', 2], ['Zero', 3], ['Unrated', null],
            ]);
            expect(rankGames(games, 99)).toEqual([]);
            expect(rankGames([])).toEqual([]);
        });
    });

    it('returns all games ordered by title', async () => {
        await seedGames(db, 3);
        const all = await getAllGames(db);
        expect(all.map((g) => g.title)).toEqual(['Game 01', 'Game 02', 'Game 03']);
        expect(all[0].category).toEqual({ id: expect.any(Number), name: 'Strategy' });
        expect(all[0].publisher).toEqual({ id: expect.any(Number), name: 'Pub One' });
    });

    it('returns all game ids ordered by title', async () => {
        await seedGames(db, 3);
        const ids = await getAllGameIds(db);
        const all = await getAllGames(db);
        expect(ids).toEqual(all.map((g) => g.id));
    });

    it('fetches a single game by id', async () => {
        await seedGames(db, 2);
        const ids = await getAllGameIds(db);
        const game = await getGameById(db, ids[0]);
        expect(game?.title).toBe('Game 01');
    });

    it('returns null for a non-existent game', async () => {
        await seedGames(db, 2);
        expect(await getGameById(db, 99999)).toBeNull();
    });
});
