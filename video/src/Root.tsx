import React from "react";
import { AbsoluteFill, Composition, Series } from "remotion";
import { BetaTutorial, TOTAL_FRAMES } from "./BetaTutorial";
import { FPS, HEIGHT, WIDTH } from "./brand";
import { ClipScene } from "./scenes/ClipScene";
import { shotSeconds, STEPS } from "./timeline";

/**
 * Just the shots of the given steps, back to back with hard cuts — for reviewing the
 * edit of a few sections without rendering the whole video.
 *   npx remotion render Fragments out/fragments.mp4 --scale=0.5 --props='{"ids":["05-edit-holds"]}'
 */
type FragmentsProps = { ids: string[] };
const fragmentSteps = (ids: string[]) => STEPS.filter((s) => ids.includes(s.id));
const shotFrames = (id: string) => Math.round(shotSeconds(STEPS.find((s) => s.id === id)!) * FPS);

const Fragments: React.FC<FragmentsProps> = ({ ids }) => (
  <AbsoluteFill>
    <Series>
      {fragmentSteps(ids).map((step) => (
        <Series.Sequence key={step.id} durationInFrames={shotFrames(step.id)}>
          <ClipScene step={step} padFrames={0} />
        </Series.Sequence>
      ))}
    </Series>
  </AbsoluteFill>
);

const REVIEW_IDS = ["04-add-holds", "05-edit-holds", "11-describe"];

export const Root: React.FC = () => (
  <>
    <Composition id="BetaTutorial" component={BetaTutorial} durationInFrames={TOTAL_FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
    <Composition
      id="Fragments"
      component={Fragments}
      defaultProps={{ ids: REVIEW_IDS }}
      calculateMetadata={({ props }) => ({
        durationInFrames: fragmentSteps(props.ids).reduce((n, s) => n + shotFrames(s.id), 0),
      })}
      durationInFrames={1}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
    />
  </>
);
