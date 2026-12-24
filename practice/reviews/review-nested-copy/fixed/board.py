class Board:
    """Moves on a game board, given as a list of rows."""

    def play(self, board, row, column, mark):
        # Copy every row so the original is not modified.
        new_board = [list(cells) for cells in board]
        new_board[row][column] = mark
        return new_board
