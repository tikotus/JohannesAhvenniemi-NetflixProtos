// import * as Clingo from "clingo-wasm";
import { Level, LevelConfig, Model } from "./model";

const gridRules = `
height(H) :- #max { R : coord(_, R) } = H.
offset(N) :- height(N2), N2 / 2 = N.
width(R, W) :- #max { N: coord(Q1, R), coord(Q2, R), Q2 - Q1 = N } = W - 1, coord(_, R).
width(W) :- #max { N : width(_, N) } = W.
index_to_coord(I, Q, R) :- I = (Q)+(R * W), width(W), offset(N_OFFSET), coord(Q, R).
index(I) :- index_to_coord(I, Q, R), coord(Q, R).
neighbor(Q1, R1, Q2, R2) :- Q2 = Q1, R2 = R1, coord(Q1, R1), coord(Q2, R2).
neighbor(Q1, R1, Q2, R2) :- Q2 = Q1 + 1, R2 = R1, coord(Q1, R1), coord(Q2, R2).
neighbor(Q1, R1, Q2, R2) :- Q2 = Q1 + 1, R2 = R1 - 1, coord(Q1, R1), coord(Q2, R2).
neighbor(Q1, R1, Q2, R2) :- Q2 = Q1, R2 = R1 - 1, coord(Q1, R1), coord(Q2, R2).
neighbor(Q1, R1, Q2, R2) :- Q2 = Q1 - 1, R2 = R1, coord(Q1, R1), coord(Q2, R2).
neighbor(Q1, R1, Q2, R2) :- Q2 = Q1 - 1, R2 = R1 + 1, coord(Q1, R1), coord(Q2, R2).
neighbor(Q1, R1, Q2, R2) :- Q2 = Q1, R2 = R1 + 1, coord(Q1, R1), coord(Q2, R2).
neighbor(I1, I2) :- index_to_coord(I1, Q1, R1), index_to_coord(I2, Q2, R2), neighbor(Q1, R1, Q2, R2).

neighbor_cells(I, N) :- #count { I2 : neighbor(I, I2), cell(I2) } = N, index(I).
filled_neighbor(I1, I2) :- neighbor(I1, I2), filled(I2).
filled_neighbors(I, N) :- #count { I2 : filled_neighbor(I, I2) } = N, index(I).
distinct_crossed_neighbors(I1, I2, N) :- #count { I : crossed_neighbor(I1, I), not neighbor(I2, I) } = N, index(I1), index(I2).
distinct_filled_neighbors(I1, I2, N) :- #count { I : filled_neighbor(I1, I), not neighbor(I2, I) } = N, index(I1), index(I2).
crossed_neighbor(I1, I2) :- neighbor(I1, I2), crossed(I2).
crossed_neighbors(I, N) :- #count { I2 : crossed_neighbor(I, I2) } = N, index(I).
non_crossed_neighbors(I, N) :- neighbor_cells(I, N_NEIGHBORS), crossed_neighbors(I, N_CROSSED), N = N_NEIGHBORS - N_CROSSED.

% Sanity checks
:- filled_neighbors(I, N1), number(I, N2), N1 > N2. % Sanity check for overfilling.
:- non_crossed_neighbors(I, N1), number(I, N2), N1 < N2. % Sanity check for overcrossing.
:- crossed(I), filled(I). % Sanity check for crossing and filling same tile
:- number(Q, R, N1), number(Q, R, N2), N1 != N2.
:- index_to_coord(I, Q1, R), index_to_coord(I, Q2, R), Q1 != Q2.
:- index_to_coord(I, Q, R1), index_to_coord(I, Q, R2), R1 != R2.
:- index_to_coord(I1, Q, R), index_to_coord(I2, Q, R), I1 != I2.

% cross(Q, R) :- cross(I), index_to_coord(I, Q, R).
% fill(Q, R) :- fill(I), index_to_coord(I, Q, R).
filled(Q, R) :- filled(I), index_to_coord(I, Q, R).
crossed(Q, R) :- crossed(I), index_to_coord(I, Q, R).
filled(I) :- filled(Q, R), index_to_coord(I, Q, R).
crossed(I) :- crossed(Q, R), index_to_coord(I, Q, R).
% neighbors(Q, R, N) :- #count { I2 : neighbor(I, I2) } = N, index(I), index_to_coord(I, Q, R).
number(Q, R, N) :- number(I, N), index_to_coord(I, Q, R).
number(I, N) :- number(Q, R, N), index_to_coord(I, Q, R).


% Difference of 3 when including filled and crossed
diff_of_3(I1, I2) :- number(I1, N1), number(I2, N2), neighbor(I1, I2), distinct_crossed_neighbors(I2, I1, N_CROSSED), distinct_filled_neighbors(I1, I2, N_FILLED), (N2 + N_CROSSED) - (N1 - N_FILLED) >= 3.
cross(I) :- diff_of_3(I1, I2), neighbor(I, I1), not neighbor(I, I2), not filled(I).
fill(I) :- diff_of_3(I1, I2), neighbor(I, I2), not neighbor(I, I1), not crossed(I).
`;

const solver6 = `
diff_of_3(I1, I2) :- number(I1, N1), number(I2, N2), neighbor(I1, I2), distinct_crossed_neighbors(I2, I1, N_CROSSED), distinct_filled_neighbors(I1, I2, N_FILLED), (N2 + N_CROSSED) - (N1 - N_FILLED) >= 3.
cross(I) :- diff_of_3(I1, I2), neighbor(I, I1), not neighbor(I, I2), not filled(I).
fill(I) :- diff_of_3(I1, I2), neighbor(I, I2), not neighbor(I, I1), not crossed(I).
`;

export async function init() {
  await clingo.init(
    "https://cdn.jsdelivr.net/npm/clingo-wasm@0.1.1/dist/clingo.wasm"
  );
}

export async function solve(model: Model) {
  const coordAtoms = model.currentLevel.config.cells.map(
    (v) => `cell(${v[0]}, ${v[1]})`
  );
  const numberAtoms = model.currentLevel.config.numbers.map(
    (v) => `number(${v[0]}, ${v[1]}, ${v[2]})`
  );
  const program =
    gridRules + solver6 + coordAtoms.concat(numberAtoms).join(". ") + ".";
  // console.log(await clingo.run(program));
}
