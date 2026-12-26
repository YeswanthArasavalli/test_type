import { durationLabel } from './copy';
import { validateExamConfiguration, type ExamConfiguration } from './exam';

const PRESET_LABELS: Record<ExamConfiguration['preset'], string> = {
  guided: 'Guided Practice',
  blind: 'Blind Feedback Practice',
  printed: 'Printed Paper Examination',
  custom: 'Custom Configuration',
};

export function ExamConfigurationSummary({ configuration }: { configuration: unknown }) {
  if (!configuration || typeof configuration !== 'object') {
    return <p className="exam-config-missing">Configuration was not recorded for this session.</p>;
  }
  const config = validateExamConfiguration(configuration as Partial<ExamConfiguration>);
  const passageMode = config.presentation === 'printed' ? 'Printed reference' : config.hiddenPassage ? 'Hidden passage' : 'On screen';
  const inputControls = [
    ['Backspace', config.allowBackspace],
    ['Delete', config.allowDelete],
    ['Arrow navigation', config.allowArrowNavigation],
    ['Home / End', config.allowHomeEnd],
    ['Tab', config.allowTab],
    ['Text selection', config.allowSelection],
    ['Mouse caret', config.allowMouseCaret],
    ['Clipboard', config.allowClipboard],
    ['Keyboard shortcuts', config.allowShortcuts],
  ].filter(([, enabled]) => enabled).map(([label]) => label);
  const feedback = [
    ['Correct character highlight', config.feedback.correctHighlight],
    ['Incorrect character highlight', config.feedback.incorrectHighlight],
    ['Current character highlight', config.feedback.currentCharacterHighlight],
    ['Current word highlight', config.feedback.currentWordHighlight],
    ['Completed text highlight', config.feedback.completedTextHighlight],
    ['Reference following', config.feedback.referenceFollowing],
    ['Live WPM', config.feedback.liveWpm],
    ['Live accuracy', config.feedback.liveAccuracy],
    ['Live error count', config.feedback.liveErrorCount],
    ['Timer', config.feedback.timer],
  ].filter(([, enabled]) => enabled).map(([label]) => label);

  return <dl className="exam-config-summary">
    <dt>Preset</dt><dd>{PRESET_LABELS[config.preset]}</dd>
    <dt>Duration</dt><dd>{durationLabel(config.durationMinutes)}</dd>
    <dt>Passage display</dt><dd>{passageMode}</dd>
    <dt>Word limit</dt><dd>{config.maxWords ? `${config.maxWords} words maximum` : 'No separate word limit'}</dd>
    <dt>When the passage ends</dt><dd>{config.passageCompletion === 'finish' ? 'Finish when the passage is complete' : 'Continue until time expires'}</dd>
    <dt>Early submission</dt><dd>{config.allowEarlySubmission ? 'Allowed' : 'Not allowed'}</dd>
    <dt>Pause</dt><dd>{config.allowPause ? 'Allowed' : 'Not allowed'}</dd>
    <dt>Mock exercise</dt><dd>{config.includeMock ? 'Required before the examination' : 'Not required'}</dd>
    <dt>Scoring profile</dt><dd>{config.scoringProfile.name}</dd>
    <dt>Allowed input controls</dt><dd>{inputControls.length ? inputControls.join(', ') : 'No special editing or navigation controls'}</dd>
    <dt>Feedback</dt><dd>{feedback.length ? feedback.join(', ') : 'No visual feedback'}</dd>
    <dt>Interruptions</dt><dd>{config.interruptionEnabled ? `${config.interruptionCount} × ${config.interruptionDurationSeconds} seconds (${config.interruptionTiming})` : 'Disabled'}</dd>
  </dl>;
}
