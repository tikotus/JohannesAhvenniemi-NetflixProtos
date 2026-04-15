import * as styles from './Vwlss.module.css';
import React, { useEffect, useRef } from 'react';
import VirtualKeyboard from './VirtualKeyboard';
import classNames from 'classnames';
import VwlssModel from '../model/game';
import { PresentationContext } from 'host/PresentationContext';
import { isVowel, getNextConsonant, removeVowels } from './Utils';
import { observer } from 'mobx-react-lite';
import { motion, AnimatePresence, useAnimation } from 'framer-motion';

const Vwlss = observer(
    ({ model, presentationContext }: { model: VwlssModel; presentationContext: PresentationContext<VwlssModel> }) => {
        const [saveState, setNewSaveState] = React.useState(model.saveState);
        model.setListener((state) => setNewSaveState(state));

        // Keep incorrect status here, not part of the model. It's just for visuals right now.
        const [incorrectFields, setIncorrectFields] = React.useState<boolean[]>(
            model.levelConfig.words.map((_) => false),
        );
        function setFieldIncorrectStatus(index: number, incorrect: boolean) {
            const newIncorrectFields = [...incorrectFields];
            newIncorrectFields[index] = incorrect;
            setIncorrectFields(newIncorrectFields);
        }
        model.onIncorrectGuess = (index, _) => {
            setFieldIncorrectStatus(index, true);
        };

        // Create a ref array to store input references
        const inputRefs = useRef<(HTMLDivElement | null)[]>([]);
        const config = model.levelConfig;
        // Initialize state for each word using config.words

        const [wordsState, setWordsState] = React.useState(
            config.words.map((word, index) => ({
                revealed: [] as number[],
                userInput: saveState.completedWordIndices.includes(index) ? word.answer.toUpperCase() : '',
            })),
        );

        const [activeIndex, setActiveIndex] = React.useState<number>(-1);

        const selectInput = (index: number) => {
            if (activeIndex != index && activeIndex != -1 && !incorrectFields[activeIndex]) {
                validateAnswer(activeIndex);
            }
            setActiveIndex(index);
        };

        const selectNextInput = (index: number) => {
            let nextIndex = (index + 1) % config.words.length;
            while (nextIndex != index && saveState.completedWordIndices.includes(nextIndex))
                nextIndex = (nextIndex + 1) % config.words.length;
            setActiveIndex(nextIndex != index ? nextIndex : -1);
        };

        const selectNextAvailableInput = (index: number) => {
            // Do nothing unless current input isn't "available"
            if (saveState.completedWordIndices.includes(index)) return selectNextInput(index);
            else return index;
        };

        // Focus the active input when activeIndex changes
        useEffect(() => {
            if (activeIndex !== null && inputRefs.current[activeIndex]) inputRefs.current[activeIndex]?.focus();
        }, [activeIndex]);

        selectNextAvailableInput(activeIndex);

        const handleInputChange = (index: number, value: string) => {
            const newState = [...wordsState];
            newState[index].userInput = value.toUpperCase();
            setFieldIncorrectStatus(index, false); // Clear incorrect state on input
            setWordsState(newState);
        };

        const validateAnswer = (index: number) => {
            const userAnswer = wordsState[index].userInput.replace(/ /g, '').trim().toUpperCase();
            // Don't do anything if all consonants are not yet in place
            // TODO: Visualize
            if (
                removeVowels(userAnswer).toUpperCase() !=
                removeVowels(model.levelConfig.words[index].answer).toUpperCase()
            ) {
                return;
            }
            if (userAnswer.length > 0)
                presentationContext.executeCommand('GuessWordCommand', { index: index, word: userAnswer });
            else {
                const newState = [...wordsState];
                setWordsState(newState);
            }
        };

        const revealHint = (index: number) => {
            const answer = config.words[index].answer;
            const currentRevealed = wordsState[index].revealed;
            // Get positions of vowels in the answer
            let vowelPositions = [];
            for (let i = 0; i < answer.length; i++) {
                if (isVowel(answer[i])) {
                    vowelPositions.push(i);
                }
            }
            const unrevealed = vowelPositions.filter((pos) => !currentRevealed.includes(pos)).reverse();
            if (unrevealed.length > 0) {
                const next = unrevealed[0];
                const newState = [...wordsState];
                newState[index].revealed.push(next);
                setWordsState(newState);
            }
        };

        const handleVirtualKeyboard = (index: number, button: string) => {
            let newValue = wordsState[index].userInput.toUpperCase();
            if (button === '{enter}') {
                validateAnswer(index);
            } else if (button === '{bksp}') {
                newValue = newValue.slice(0, -1);
                handleInputChange(index, newValue);
            } else if (button === '{space}') {
                newValue += ' ';
                handleInputChange(index, newValue);
            } else if (button.length === 1 && /[a-zA-Z]/.test(button)) {
                if (!isVowel(button)) {
                    const nextExpected = getNextConsonant(newValue, config.words[index].answer);
                    if (button.toUpperCase() !== nextExpected) return; // ignore incorrect consonant key
                }
                newValue += button;
                handleInputChange(index, newValue);
            } else {
                console.log(button);
            }
        };

        // Update getDisplayWord to use special rendering only if active is true
        const getDisplayWord = (answer: string, revealed: number[], userInput: string, active: boolean) => {
            if (!active) {
                // Normal rendering: show revealed vowels, render all consonants normally.
                return (
                    <>
                        {answer.split('').map((char, i) =>
                            isVowel(char) ? (
                                revealed.includes(i) ? (
                                    <span key={i} className={styles.vowelHighlight}>
                                        {char}
                                    </span>
                                ) : (
                                    <span key={i}></span>
                                )
                            ) : (
                                <span key={i}>{char}</span>
                            ),
                        )}
                    </>
                );
            }
            // Special rendering: highlight next consonant and dim the not yet used ones.
            const typedCount = userInput.split('').filter((ch) => !isVowel(ch)).length;
            let consonantIndex = 0;
            return (
                <>
                    {answer.split('').map((char, i) => {
                        if (isVowel(char)) {
                            return revealed.includes(i) ? (
                                <span key={i} className={styles.vowelHighlight}>
                                    {char}
                                </span>
                            ) : (
                                <span key={i}></span>
                            );
                        } else {
                            let element;
                            if (consonantIndex < typedCount) element = <span key={i}>{char}</span>;
                            else if (consonantIndex === typedCount) {
                                element = (
                                    <span key={i} className={styles.nextConsonant}>
                                        {char}
                                    </span>
                                );
                            } else {
                                element = (
                                    <span key={i} className={styles.notUsed}>
                                        {char}
                                    </span>
                                );
                            }
                            consonantIndex++;
                            return element;
                        }
                    })}
                </>
            );
        };

        // In the render, update call to getDisplayWord with userInput

        return (
            <div className={classNames(styles.gameContainer, styles['dflt'])}>
                {config.themeClue ? <div className={styles.themeClue}>{config.themeClue}</div> : <></>}
                {saveState.completedWordIndices.length == config.words.length ? <h1 className={styles.hiddenTheme}>{config.theme}</h1> : null}
                {config.words.map((word, index) => (
                    <div key={index} className={styles.wordEntry}>
                        <div className={styles.wordRow}>
                            <div className={styles.consonants}>
                                {getDisplayWord(
                                    word.answer,
                                    wordsState[index].revealed,
                                    wordsState[index].userInput,
                                    activeIndex === index /* active if the input is focused */,
                                )}
                                &nbsp;&nbsp;&nbsp;<span className={styles.clue}>{word.clue}</span>
                            </div>
                        </div>
                        <div className={styles.inputRow}>
                            <motion.div
                                initial={{
                                    scale: 1.0,
                                }}
                                animate={{
                                    scale: activeIndex == index ? 1.01 : 1.0,
                                }}
                            >
                                <input
                                    ref={(el) => {
                                        inputRefs.current[index] = el;
                                    }}
                                    type="text"
                                    value={
                                        saveState.completedWordIndices.includes(index)
                                            ? model.levelConfig.words[index].answer
                                            : wordsState[index].userInput
                                    }
                                    disabled={saveState.completedWordIndices.includes(index)}
                                    onChange={(e) => handleInputChange(index, e.target.value)}
                                    onFocus={() => selectInput(index)}
                                    /*
                                onBlur={() => {
                                    if (activeIndex == index) {
                                        validateAnswer(index);
                                        setActiveIndex(-1);
                                    }
                                }}
                                */
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            // selectInput(-1);
                                            validateAnswer(index);
                                        }
                                    }}
                                    className={classNames(
                                        styles.input,
                                        incorrectFields[index] ? styles.wrong : null,
                                        activeIndex == index ? styles.active : null,
                                        saveState.completedWordIndices.includes(index) ? styles.correct : null,
                                    )}
                                    placeholder="Your answer..."
                                    inputMode="none"
                                />
                            </motion.div>
                            <button
                                className={styles.hintBtn}
                                onClick={(e) => {
                                    e.preventDefault();
                                    revealHint(index);
                                }}
                                // tabIndex="-1"
                            >
                                ?
                            </button>
                            {/* Removed single VirtualKeyboard rendering here */}
                        </div>
                    </div>
                ))}
                {activeIndex !== -1 && (
                    <VirtualKeyboard
                        onKeyPress={(button) => handleVirtualKeyboard(activeIndex, button)}
                        answer={model.levelConfig.words[activeIndex].answer}
                        input={wordsState[activeIndex].userInput}
                    />
                )}
            </div>
        );
    },
);

export default Vwlss;
