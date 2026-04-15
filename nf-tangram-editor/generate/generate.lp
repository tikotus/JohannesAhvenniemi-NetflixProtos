number(1..6).
row(1..6).
col(1..6).

{ cell(X, Y, N) : number(N) } = 1 :- row(Y), col(X).

% Test
:- cell(X, Y1, N1), cell(X, Y2, N2), Y1 != Y2, N1 == N2.
:- cell(X1, Y, N1), cell(X2, Y, N2), X1 != X2, N1 == N2.

#show cell/3.
