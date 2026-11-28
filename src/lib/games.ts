import { eq, asc } from 'drizzle-orm';
import type { Database } from './db';
import { games, categories, publishers } from '../../db/schema';
import type { Game } from '../types/game';

const gameSelection = {
    id: games.id,
    title: games.title,
    description: games.description,
    starRating: games.starRating,
    categoryId: categories.id,
    categoryName: categories.name,
    publisherId: publishers.id,
    publisherName: publishers.name,
};

type GameSelectionRow = {
    id: number;
    title: string;
    description: string;
    starRating: number | null;
    categoryId: number | null;
    categoryName: string | null;
    publisherId: number | null;
    publisherName: string | null;
};

function mapGame(row: GameSelectionRow): Game {
    return {
        id: row.id,
        title: row.title,
        description: row.description,
        starRating: row.starRating,
        category:
            row.categoryId !== null && row.categoryName !== null
                ? { id: row.categoryId, name: row.categoryName }
                : null,
        publisher:
            row.publisherId !== null && row.publisherName !== null
                ? { id: row.publisherId, name: row.publisherName }
                : null,
    };
}

function baseGamesQuery(db: Database) {
    return db
        .select(gameSelection)
        .from(games)
        .leftJoin(categories, eq(games.categoryId, categories.id))
        .leftJoin(publishers, eq(games.publisherId, publishers.id));
}

/** All games ordered by title. */
export async function getAllGames(db: Database): Promise<Game[]> {
    const rows = await baseGamesQuery(db).orderBy(asc(games.title));
    return rows.map(mapGame);
}

export interface RankedGame {
    game: Game;
    rank: number | null;
}

/** Rank games within the selected category, sharing positions for equal ratings. */
export function rankGames(games: Game[], categoryId?: number): RankedGame[] {
    const sorted = games
        .filter((game) => categoryId === undefined || game.category?.id === categoryId)
        .slice()
        .sort((a, b) => {
            if (a.starRating === null && b.starRating !== null) return 1;
            if (a.starRating !== null && b.starRating === null) return -1;
            if (a.starRating !== null && b.starRating !== null && a.starRating !== b.starRating) {
                return b.starRating - a.starRating;
            }
            return (a.title < b.title ? -1 : a.title > b.title ? 1 : 0) || a.id - b.id;
        });

    let rank = 0;
    let previousRating: number | null = null;
    return sorted.map((game, index) => {
        if (game.starRating === null) return { game, rank: null };
        if (game.starRating !== previousRating) rank = index + 1;
        previousRating = game.starRating;
        return { game, rank };
    });
}

/** All game ids ordered by title. */
export async function getAllGameIds(db: Database): Promise<number[]> {
    const rows = await db.select({ id: games.id }).from(games).orderBy(asc(games.title));
    return rows.map((row) => row.id);
}

/** A single game by id, or null when it does not exist. */
export async function getGameById(db: Database, id: number): Promise<Game | null> {
    const row = await baseGamesQuery(db).where(eq(games.id, id)).get();
    return row ? mapGame(row) : null;
}
