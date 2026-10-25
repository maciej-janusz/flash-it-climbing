import type { Tutorial } from "../tutorial";
import { BETA } from "./beta";
import { EXPLORE } from "./explore";
import { TOPO } from "./topo";

export const VIDEOS = { beta: BETA, topo: TOPO, explore: EXPLORE } satisfies Record<string, Tutorial>;
export type VideoId = keyof typeof VIDEOS;
