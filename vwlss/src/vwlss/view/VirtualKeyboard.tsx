import React, { Component } from 'react';
import Keyboard from 'react-simple-keyboard';
import 'react-simple-keyboard/build/css/index.css';
import './VirtualKeyboard.css';
import * as Utils from './Utils';

interface VirtualKeyboardProps {
    onKeyPress: (button: string) => void;
    input: string;
    answer: string;
}

class VirtualKeyboard extends Component<VirtualKeyboardProps> {
    keyboard: unknown;

    state = {
        layoutName: 'default',
    };

    render() {
        const nextConsonant = Utils.getNextConsonant(this.props.input, this.props.answer);
        const theme = [
            { class: 'custom-vowel', buttons: Utils.vowels.toUpperCase().split('').join(' ') },
            { class: 'custom-inactive', buttons: Utils.consonants.toUpperCase().split('').join(' ') },
            { class: 'custom-enter', buttons: '{enter}' },
            { class: 'custom-space', buttons: '{space}' },
            { class: 'custom-backspace', buttons: '{space}' },
        ];
        if (nextConsonant) {
            theme.push({ class: 'custom-next-consonant', buttons: nextConsonant });
        }
        const consonants = Utils.removeVowels(this.props.answer);
        theme.push({ class: 'custom-active-consonant', buttons: consonants.toUpperCase().split('').join(' ') });
        
        return (
            <div
                style={{
                    position: 'fixed',
                    bottom: 0,
                    left: 0,
                    right: 0,
                    zIndex: 1000,
                }}
            >
                <Keyboard
                    keyboardRef={(r) => (this.keyboard = r)}
                    layoutName={this.state.layoutName}
                    onKeyPress={this.props.onKeyPress}
                    theme="vwlss"
                    preventMouseDownDefault={true}
                    layout={{
                        default: [
                            'Q W E R T Y U I O P',
                            'A S D F G H J K L',
                            'Z X C V B N M {bksp}',
                            '{space} {enter}',
                        ],
                    }}
                    display={{
                        '{bksp}': '⌫', // backspace icon
                        '{space}': '␣', // space icon, you can change it as needed
                        '{enter}': '⏎', // enter icon, you can change it as needed
                    }}
                    buttonTheme={theme}
                />
            </div>
        );
    }
}

export default VirtualKeyboard;
