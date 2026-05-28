import reponseAlertSound from "../assets/sound/sound_notify.mp3";

/**
 * Plays the chat response notification sound.
 */
export function playResponseSound() {
    const sound = new Audio(reponseAlertSound);
    sound.play();
}