import { FunctionComponent, useEffect, useMemo, useState } from "react";
import { range, sum } from "lodash";
import { Hex } from "./Hex";
import useWindowDimensions, { Breakpoints } from "../hooks/useWindowDimensions";
import { PieceColor } from "../types/ChessPiece";
import { blackStartPosition, whiteStartPosition } from "../types/startPosition";
import { getPossibleNextPositions } from "../utilities/getPossibleNextPositions";
import { getNextBotMove, isChecked } from "../botLogic.ts/nextMove";
import { updateBoardState } from "../utilities/updateBoardState";
import { PositionedPiece } from "../types/positionedPiece";
import { TailwindColor } from "../types/tailwindColor";
import {
  getAccentColorForBoardColor,
  getTrailColorForBoardColor,
} from "../utilities/getAccentForBoardColor";
import { ColorSelection } from "./ColorSelection";
import { Position, xCoordinateLetter } from "../types/position";
import { MoveHistory } from "../types/moveHistory";
import { MoveHistoryDisplay } from "./MoveHistory";
import { CoordinateNumbering } from "./CoordinateNumbering";
import { getFieldColorMap } from "../utilities/getFieldColorMap";

const rows = [6, 7, 8, 9, 10, 11, 10, 9, 8, 7, 6];
const variantRotation = [200, 400, 600];
const showCoordinateGrid = false;
const botDelay = 100; // delay of bot's move in ms (so that you can see what it does)

export const Gameboard: FunctionComponent = ({}) => {
  const [color, setColor] = useState<TailwindColor>("slate");
  // computer player is disabled (two-player game); set to true to play against the bot again
  const [isPlayingAgainstBot, setIsPlayingAgainstBot] = useState(false);
  const accentColor = useMemo(
    () => getAccentColorForBoardColor(color),
    [color]
  );
  const trailColor = useMemo(() => getTrailColorForBoardColor(color), [color]);
  const [trailFields, setTrailFields] = useState<Position[]>([]);

  const { width } = useWindowDimensions();
  const [currentPlayer, setCurrentPlayer] = useState(PieceColor.WHITE);

  const rowOffset = width > Breakpoints.SM ? 30 : 20;
  const columnOffset = width > Breakpoints.SM ? 51 : 34;

  const [pieces, setPieces] = useState<PositionedPiece[]>(
    blackStartPosition
      .map((piece) => ({ ...piece, color: PieceColor.BLACK }))
      .concat(
        whiteStartPosition.map((piece) => ({
          ...piece,
          color: PieceColor.WHITE,
        }))
      )
  );

  const [selectedPiece, setSelectedPiece] = useState<PositionedPiece | null>(
    null
  );

  const [moveHistory, setMoveHistory] = useState<MoveHistory[]>([]);

  const possibleNextPositions = useMemo(() => {
    if (!selectedPiece) return [];
    return getPossibleNextPositions(
      selectedPiece,
      pieces.filter((p) => p.color === selectedPiece.color),
      pieces.filter((p) => p.color !== selectedPiece.color),
      getFieldColorMap(pieces)
    );
  }, [selectedPiece]);

  useEffect(() => {
    console.log(
      "Number of legal next moves:",
      sum(
        pieces
          .filter((p) => p.color === currentPlayer)
          .map(
            (piece) =>
              getPossibleNextPositions(
                piece,
                pieces.filter((p) => p.color === currentPlayer),
                pieces.filter((p) => p.color !== currentPlayer),
                getFieldColorMap(pieces)
              ).length
          )
      )
    );
  }, [currentPlayer]);

  function playPosition(x: number, y: number) {
    if (!selectedPiece) return;
    let { newPieces, capture } = updateBoardState(
      selectedPiece,
      { x, y },
      pieces
    );
    setMoveHistory((moveHistory) => [
      ...moveHistory,
      {
        from: { x: selectedPiece.x, y: selectedPiece.y },
        to: { x, y },
        color: selectedPiece.color,
        pieceType: selectedPiece.type,
        capture,
        check: isChecked(
          newPieces.filter((p) => p.color !== selectedPiece.color),
          newPieces.filter((p) => p.color === selectedPiece.color),
          getFieldColorMap(newPieces)
        ),
      },
    ]);
    setSelectedPiece(null);
    setPieces(newPieces);
    // switch player or let bot move
    // TODO: bot can only be black currently
    if (isPlayingAgainstBot) {
      setTimeout(() => {
        const startTime = Date.now();
        const [botSelectedPiece, botTargetPosition] = getNextBotMove(
          newPieces,
          PieceColor.BLACK
        );
        console.log("Bot took", Date.now() - startTime, "ms to move");

        setTrailFields([botTargetPosition, botSelectedPiece]);
        const updatedBoardState = updateBoardState(
          botSelectedPiece,
          botTargetPosition,
          newPieces
        );
        newPieces = updatedBoardState.newPieces;

        setMoveHistory((moveHistory) => [
          ...moveHistory,
          {
            from: { x: botSelectedPiece.x, y: botSelectedPiece.y },
            to: botTargetPosition,
            color: botSelectedPiece.color,
            pieceType: botSelectedPiece.type,
            capture: updatedBoardState.capture,
            check: isChecked(
              newPieces.filter((p) => p.color !== selectedPiece.color),
              newPieces.filter((p) => p.color === selectedPiece.color),
              getFieldColorMap(newPieces)
            ),
          },
        ]);
        setPieces(newPieces);
      }, botDelay);
    } else
      setCurrentPlayer((currentPlayer) =>
        currentPlayer === PieceColor.WHITE ? PieceColor.BLACK : PieceColor.WHITE
      );
  }

  return (
    <div className="grid justify-center content-center h-screen bg-slate-800 overflow-hidden relative justify-items-center font-mono">
      {width > Breakpoints.MD && (
        <MoveHistoryDisplay moveHistory={moveHistory} />
      )}
      <div className="relative w-[374px] sm:w-[560px] h-[440px] sm:h-[660px]">
        {rows.map((rowLength, rowIndex) => (
          <div key={rowIndex}>
            {range(rowLength).map((i) => {
              const x = i + (rowIndex > 5 ? 11 - rowLength : 0);
              const y = x - rowIndex + 5;
              const piece = pieces.find(
                (piece) => piece.x === x && piece.y === y
              );
              const isSelected =
                selectedPiece?.x === x && selectedPiece?.y === y;
              const isPossibleNextPosition = possibleNextPositions.some(
                (position) => position.x === x && position.y === y
              );
              const isTrail = trailFields.some(
                (position) => position.x === x && position.y === y
              );
              return (
                <div
                  style={{
                    position: "absolute",
                    top: `${(rowIndex + x) * rowOffset}px`,
                    marginLeft: `${(x - rowIndex) * columnOffset + columnOffset * 5}px`,
                  }}
                  onClick={() => {
                    if (!isPossibleNextPosition || !selectedPiece)
                      setSelectedPiece(
                        currentPlayer === piece?.color ? piece : null
                      );
                    else {
                      playPosition(x, y);
                    }
                  }}
                  key={i}
                >
                  <Hex
                    variant={
                      isSelected
                        ? 600
                        : isPossibleNextPosition || isTrail
                          ? 400
                          : variantRotation[
                              (rowIndex +
                                i +
                                (rowIndex > 5 ? 11 - rowLength : 0)) %
                                3
                            ]
                    }
                    color={
                      isSelected || isPossibleNextPosition
                        ? accentColor
                        : isTrail
                          ? trailColor
                          : color
                    }
                    hoverColor={!isSelected}
                    piece={piece}
                  >
                    {showCoordinateGrid
                      ? `${xCoordinateLetter(x)} ${y + 1}`
                      : ""}
                  </Hex>
                </div>
              );
            })}
          </div>
        ))}
        <CoordinateNumbering
          rowOffset={rowOffset}
          columnOffset={columnOffset}
        />
      </div>
      <ColorSelection setColor={setColor} />
    </div>
  );
};
