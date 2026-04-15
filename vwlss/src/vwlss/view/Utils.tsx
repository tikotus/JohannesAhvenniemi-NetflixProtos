export const vowels = 'aeiouy';
export const consonants = 'bcdfghjklmnpqrstvwxz';

export function isVowel(c: string) {
    return vowels.toUpperCase().includes(c.toUpperCase());
}

export function getNextConsonant(str: string, answer: string) {
    const currentConsonants = str
        .split('')
        .filter((ch) => !isVowel(ch))
        .join('');
    const answerConsonants = answer
        .split('')
        .filter((ch) => !isVowel(ch))
        .join('');
    
    const result = answerConsonants[currentConsonants.length]?.toUpperCase() || '';
    return result;
}

export function removeVowels(str:string) {
    return str.replace(/[aeiouy]/gi, '')
}

export function removeConsonants(str:string) {
    return str.replace(/^[aeiouy]/gi, '')
}