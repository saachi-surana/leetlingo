class Board:
    """Moves on a game board, given as a list of rows."""

    def play(self, board, row, column, mark):
        # Copy the board so the original is not modified.
        new_board = list(board)
        new_board[row][column] = mark
        return new_board
