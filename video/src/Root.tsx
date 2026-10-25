import React from "react";
import { AbsoluteFill, Composition, Series } from "remotion";
import { FPS, HEIGHT, WIDTH } from "./brand";
import { ClipScene } from "./scenes/ClipScene";
import { totalFrames, TutorialVideo } from "./TutorialVideo";
import { shotSeconds } from "./tutorial";
import { VIDEOS, type VideoId } from "./videos";

/**
 * Just the shots of some steps of one video, back to back with hard cuts — for
 * reviewing the edit of a few sections without rendering the whole video.
 *   npx remotion render Fragments out/fragments.mp4 --scale=0.5 --props='{"video":"topo","ids":["04-add-routes"]}'
 */
type FragmentsProps = { video: VideoId; ids: string[] };
const fragmentSteps = ({ video, ids }: FragmentsProps) => VIDEOS[video].steps.filter((s) => ids.length === 0 || ids.includes(s.id));
const frames = (seconds: number) => Math.round(seconds * FPS);

const Fragments: React.FC<FragmentsProps> = (props) => (
  <AbsoluteFill>
    <Series>
      {fragmentSteps(props).map((step) => (
        <Series.Sequence key={step.id} durationInFrames={frames(shotSeconds(step))}>
          <ClipScene step={step} footage={VIDEOS[props.video].footage} padFrames={0} />
        </Series.Sequence>
      ))}
    </Series>
  </AbsoluteFill>
);

const VIDEO = { fps: FPS, width: WIDTH, height: HEIGHT };

export const Root: React.FC = () => (
  <>
    <Composition id="BetaTutorial" component={TutorialVideo} defaultProps={{ video: VIDEOS.beta }} durationInFrames={totalFrames(VIDEOS.beta)} {...VIDEO} />
    <Composition id="TopoTutorial" component={TutorialVideo} defaultProps={{ video: VIDEOS.topo }} durationInFrames={totalFrames(VIDEOS.topo)} {...VIDEO} />
    <Composition id="ExploreTutorial" component={TutorialVideo} defaultProps={{ video: VIDEOS.explore }} durationInFrames={totalFrames(VIDEOS.explore)} {...VIDEO} />
    <Composition
      id="Fragments"
      component={Fragments}
      defaultProps={{ video: "topo" as VideoId, ids: [] as string[] }}
      calculateMetadata={({ props }) => ({ durationInFrames: Math.max(1, fragmentSteps(props).reduce((n, s) => n + frames(shotSeconds(s)), 0)) })}
      durationInFrames={1}
      {...VIDEO}
    />
  </>
);
