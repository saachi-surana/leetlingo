from board import Board


class Driver:
    def play(self, board, row, column, mark):
        return Board().play(board, row, column, mark)

    def original_after(self, board, row, column, mark):
        """The caller's board after a move was played on a copy."""
        Board().play(board, row, column, mark)
        return board
