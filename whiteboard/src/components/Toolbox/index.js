import React, { useContext } from "react";

import cx from "classnames";
import classes from "./index.module.css";
import {
  COLORS,
  FILL_TOOL_TYPES,
  SIZE_TOOL_TYPES,
  STROKE_TOOL_TYPES,
  TOOL_ITEMS,
} from "../../constants";
import boardContext from "../../store/board-context";
import toolboxContext from "../../store/toolbox-context";

const Toolbox = () => {
  const { activeToolItem } = useContext(boardContext);
  const { toolboxState, changeStroke, changeFill, changeSize } =
    useContext(toolboxContext);

  if (activeToolItem === TOOL_ITEMS.ERASER || activeToolItem === TOOL_ITEMS.SELECT) {
    return null;
  }

  const strokeColor = toolboxState[activeToolItem]?.stroke;
  const fillColor = toolboxState[activeToolItem]?.fill;
  const size = toolboxState[activeToolItem]?.size;

  return (
    <div className={classes.container}>
      {STROKE_TOOL_TYPES.includes(activeToolItem) && (
        <div className={classes.selectOptionContainer}>
          <div className={classes.toolBoxLabel}>Stroke</div>
          <div className={classes.colorsContainer}>
            <input
              className={classes.colorPicker}
              type="color"
              value={strokeColor}
              onChange={(event) =>
                changeStroke(activeToolItem, event.target.value)
              }
              aria-label="Stroke color picker"
            />
            {Object.keys(COLORS).map((key) => (
              <button
                key={key}
                type="button"
                className={cx(classes.colorBox, {
                  [classes.activeColorBox]: strokeColor === COLORS[key],
                })}
                style={{ backgroundColor: COLORS[key] }}
                onClick={() => changeStroke(activeToolItem, COLORS[key])}
                aria-label={`Use ${key.toLowerCase()} stroke`}
              />
            ))}
          </div>
        </div>
      )}

      {FILL_TOOL_TYPES.includes(activeToolItem) && (
        <div className={classes.selectOptionContainer}>
          <div className={classes.toolBoxLabel}>Fill Color</div>
          <div className={classes.colorsContainer}>
            {fillColor === null ? (
              <button
                type="button"
                className={cx(classes.colorPicker, classes.noFillColorBox)}
                onClick={() => changeFill(activeToolItem, COLORS.BLACK)}
                aria-label="Add fill color"
              />
            ) : (
              <input
                className={classes.colorPicker}
                type="color"
                value={fillColor}
                onChange={(event) =>
                  changeFill(activeToolItem, event.target.value)
                }
                aria-label="Fill color picker"
              />
            )}
            <button
              type="button"
              className={cx(classes.colorBox, classes.noFillColorBox, {
                [classes.activeColorBox]: fillColor === null,
              })}
              onClick={() => changeFill(activeToolItem, null)}
              aria-label="No fill"
            />
            {Object.keys(COLORS).map((key) => (
              <button
                key={key}
                type="button"
                className={cx(classes.colorBox, {
                  [classes.activeColorBox]: fillColor === COLORS[key],
                })}
                style={{ backgroundColor: COLORS[key] }}
                onClick={() => changeFill(activeToolItem, COLORS[key])}
                aria-label={`Use ${key.toLowerCase()} fill`}
              />
            ))}
          </div>
        </div>
      )}

      {SIZE_TOOL_TYPES.includes(activeToolItem) && (
        <div className={classes.selectOptionContainer}>
          <div className={classes.toolBoxLabel}>
            {activeToolItem === TOOL_ITEMS.TEXT ? "Font Size" : "Brush Size"}
          </div>
          <input
            type="range"
            min={activeToolItem === TOOL_ITEMS.TEXT ? 12 : 1}
            max={activeToolItem === TOOL_ITEMS.TEXT ? 64 : 16}
            step={1}
            value={size}
            onChange={(event) =>
              changeSize(activeToolItem, Number(event.target.value))
            }
            aria-label={
              activeToolItem === TOOL_ITEMS.TEXT ? "Font size" : "Brush size"
            }
          />
        </div>
      )}
    </div>
  );
};

export default Toolbox;
