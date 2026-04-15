import React, { useEffect, useState } from 'react';
import Form from '@rjsf/core';
import validator from '@rjsf/validator-ajv8';

// === Schema ===
const schema = {
    title: 'Level Config',
    type: 'object',
    properties: {
        themeClue: { type: 'string', title: 'Theme Clue', default: undefined },
        theme: { type: 'string', title: 'Theme', default: undefined },
        words: {
            type: 'array',
            title: 'Words',
            items: {
                type: 'object',
                required: ['answer', 'clue'],
                properties: {
                    answer: { type: 'string', title: 'Answer' },
                    clue: { type: 'string', title: 'Clue' },
                },
            },
            default: [
                { answer: undefined, clue: undefined },
                { answer: undefined, clue: undefined },
                { answer: undefined, clue: undefined },
                { answer: undefined, clue: undefined },
                { answer: undefined, clue: undefined },
            ],
        },
    },
};

const uiSchema = {
    theme: {
        'ui:placeholder': 'Hidden theme',
    },
    themeClue: {
        'ui:placeholder': 'Theme clue (title)',
    },
    'ui:submitButtonOptions': {
        norender: false, // set to true to hide it completely
        submitText: 'Copy To Clipboard',
    },
    words: {
        items: {
            answer: {
                'ui:options': {
                    colIndex: 1,
                },
                'ui:placeholder': 'Answer',
            },
            clue: {
                'ui:options': {
                    colIndex: 2,
                },
                'ui:placeholder': 'Clue',
            },
        },
    },
};

// === Custom Templates ===
const CustomObjectFieldTemplate = ({ properties, uiSchema }) => {
    if (uiSchema.clue) {
        return (
            <>
                {properties.map((prop, index) => (
                    <div key={prop.name} className={`col col-${index + 1}`}>
                        {prop.content}
                    </div>
                ))}
            </>
        );
    } else
        return (
            <>
                {properties.map((prop) => (
                    <div className="obj" key={prop.name}>
                        {prop.content}
                    </div>
                ))}
            </>
        );
};

const CustomFieldTemplate = ({ children, errors }) => {
    return (
        <>
            {children}
            {errors}
        </>
    );
};

const CustomArrayFieldTemplate = (props) => (
    <div className="word-array">
        <div className="row">
            <div className="col col-1">Answer</div>
            <div className="col col-2">Clue</div>
            <div className="col col-3"></div>
        </div>

        {props.items.map((element) => (
            <div key={element.key} className="row">
                {element.children}
                <div className="col col-3">
                    {element.hasMoveUp && (
                        <button type="button" onClick={element.onReorderClick(element.index, element.index - 1)}>
                            ↑
                        </button>
                    )}
                    {element.hasMoveDown && (
                        <button type="button" onClick={element.onReorderClick(element.index, element.index + 1)}>
                            ↓
                        </button>
                    )}
                    {element.hasRemove && (
                        <button type="button" onClick={element.onDropIndexClick(element.index)}>
                            ✕
                        </button>
                    )}
                </div>
            </div>
        ))}

        {props.canAdd && <button onClick={props.onAddClick}>+ Add Word</button>}
    </div>
);

const CustomSubmitButton = (props) => {
    const { onTest } = props;

    return (
        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
            <button type="submit">Copy to Clipboard</button>
            <button
                type="button"
                onClick={() => {
                    console.log('Test?');
                    onTest();
                }}
            >
                Test
            </button>
        </div>
    );
};

function toBase64(str) {
  return btoa(unescape(encodeURIComponent(str)));
}

function processFormData(formData) {
    formData = JSON.parse(JSON.stringify(formData)); // Clone
    formData.words = formData.words.map(word => {
        const alternatives = word.answer?.split("/") ?? [];
        return ({...word, answer:alternatives[0], alternatives:alternatives})});
    return formData
}

// === App Component ===
function App() {
    const [formData, setFormData] = useState({});

    const handleSubmit = (formData) => {
        const json = JSON.stringify(processFormData(formData));

        navigator.clipboard
            .writeText(json)
            .then(() => {
                console.log('✅ JSON copied to clipboard!');
            })
            .catch((err) => {
                console.error('❌ Failed to copy:', err);
            });

        setFormData(formData);
    };

    const handlePaste = async () => {
        try {
            const text = await navigator.clipboard.readText();
            const parsed = JSON.parse(text);
            setFormData(parsed);
            console.log('📋 Pasted JSON loaded into form.');
        } catch (error) {
            console.error('❌ Failed to parse clipboard content as JSON:', error);
            alert('Invalid JSON in clipboard.');
        }
    };

    useEffect(() => {
        const formEl = document.querySelector('form');
        if (!formEl) return;

        const handleKeyDown = (e) => {
            if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type === 'text') {
                e.preventDefault();
            }
        };

        formEl.addEventListener('keydown', handleKeyDown);
        return () => formEl.removeEventListener('keydown', handleKeyDown);
    }, []);

    return (
        <div>
            <h2>Vwlss Editor</h2>

            <button onClick={handlePaste} style={{ marginBottom: '1rem' }}>
                Paste from Clipboard
            </button>

            <Form
                schema={schema}
                uiSchema={uiSchema}
                validator={validator}
                formData={formData}
                onChange={(e) => setFormData(e.formData)}
                onSubmit={({ formData }) => {
                    handleSubmit(formData);
                }}
                templates={{
                    ObjectFieldTemplate: CustomObjectFieldTemplate,
                    ArrayFieldTemplate: CustomArrayFieldTemplate,
                    FieldTemplate: CustomFieldTemplate,
                    ButtonTemplates: {
                        SubmitButton: (props) => (
                            <CustomSubmitButton
                                {...props}
                                onTest={() => {
                                    const str = JSON.stringify(processFormData(formData));
                                    console.log(str);
                                    const str64 = toBase64(str);
                                    console.log(str64);
                                    window.open(
                                        'https://adartis.fi/share/vwlss-250911-01?level=' + str64,
                                        '_blank',
                                        'noopener,noreferrer',
                                    );
                                }}
                            />
                        ),
                    },
                }}
            />
        </div>
    );
}

export default App;
