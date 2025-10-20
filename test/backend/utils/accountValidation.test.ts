import { assert, expect } from 'chai';
import { validateEmail, validatePassword } from '../../../src/backend/utils/utils';

describe('Email and Password Syntax Check', () => {

    describe('Email', () => {
        describe('LocalPart', () => {
            it('normal email => true', () => {
                const email = 'thefourfrogmen@gmail.com';
                assert.isTrue(validateEmail(email));
            });

            it('less normal email => true', () => {
                const email = 'mareigh.loosieyee.luuuuuou@tragediegh.net';
                assert.isTrue(validateEmail(email));
            });
    
            it('lots of punctuation, numbers => true', () => {
                const email = "!#$%&'*+-/=?^_`{|}~1234567890@gmail.com";
                assert.isTrue(validateEmail(email));
            });

            it('upper case => true', () => {
                const email = "QWERTYUIOPASDFGHJKLZXCVBNM@gmail.com";
                assert.isTrue(validateEmail(email));
            });

            it('lower case => true', () => {
                const email = "qwertyuiopasdfghjklzxcvbnm@gmail.com";
                assert.isTrue(validateEmail(email));
            });
    
            it('. in middle => true', () => {
                const email = 'the.four.frogmen@gmail.com';
                assert.isTrue(validateEmail(email));
            });

            it('valid but really long => true', () => {
                const email = 'theendisnevertheendisnevertheendisnevertheendisnevertheendisneve@gmail.com';
                assert.isTrue(validateEmail(email));
            });

            it('. at beginning => false', () => {
                const email = '.the.four.frogmen@gmail.com';
                assert.isFalse(validateEmail(email));
            });
    
            it('. at end => false', () => {
                const email = 'the.four.frogmen.@gmail.com';
                assert.isFalse(validateEmail(email));
            });
    
            it('.. => false', () => {
                const email = 'the.four..frogmen@gmail.com';
                assert.isFalse(validateEmail(email));
            });

            it('invalid characters: () => false', () => {
                let specialChars = ['\"', '(', ')', ',', '<', '>', `\\`, '[', ']', ';', ':', ];
                for( let char of specialChars ) {
                    let email = `the${char}fourfrogmen@gmail.com`;
                    assert.isFalse(validateEmail(email));
                }
            });

            it('multiple @ => false', () => {
                const email = 'the.four@frogmen@gmail.com';
                assert.isFalse(validateEmail(email));
            });

            it('valid but too long by 1 character => false', () => {
                const email = 'theendisnevertheendisnevertheendisnevertheendisnevertheendisnever@gmail.com';
                assert.isFalse(validateEmail(email));
            });
            
            it('valid but too long => false', () => {
                const email = 'theendisnevertheendisnevertheendisnevertheendisnevertheendisnevertheend@gmail.com';
                assert.isFalse(validateEmail(email));
            });
        });

        describe('Domain', () => {
            it('normal email => true', () => {
                const email = 'thefourfrogmen@gmail.com';
                assert.isTrue(validateEmail(email));
            });

            it('less normal email => true', () => {
                const email = 'thefourfrogmen@tragediegh.net';
                assert.isTrue(validateEmail(email));
            });
    
            it('no .com => true', () => {
                const email = "thefourfrogmen@gmail";
                assert.isTrue(validateEmail(email));
            });

            it('.___.____. => true', () => {
                const email = "thefourfrogmen@gmail.com.co.uk";
                assert.isTrue(validateEmail(email));
            });

            it('all valid characters => true', () => {
                const email = "thefourfrogmen@QWERTYUIOPASDFGHJKLZXCVBNM.qwertyuiopasdfghjklzxcvbnm.1234567890";
                assert.isTrue(validateEmail(email));
            });
    
            it('- in middle => true', () => {
                const email = 'thefourfrogmen@g-mail.com';
                assert.isTrue(validateEmail(email));
            });

            it('-- => true', () => {
                const email = 'thefourfrogmen@g--mail.com';
                assert.isTrue(validateEmail(email));
            });

            it('valid but really long (local) => true', () => {
                const email = 'thefourfrogmen@theendisnevertheendisnevertheendisnevertheendisnevertheendisnev.com';
                assert.isTrue(validateEmail(email));
            });

            it('valid but really long => true', () => {
                const email = 'thefourfrogmen@gmailgmailgmailgmailgmailgmailgmailgmailgmailgmail.gmailgmailgmailgmailgmailgmailgmailgmailgmailgmail.gmailgmailgmailgmailgmailgmailgmailgmailgmailgmail.gmailgmailgmailgmailgmailgmailgmailgmailgmailgmail.gmailgmailgmailgmailgmailgmailgmailgmailgmailgmai';
                assert.isTrue(validateEmail(email));
            });

            it('- at beginning => false', () => {
                const email = 'thefourfrogmen@-gmail.com';
                assert.isFalse(validateEmail(email));
            });
    
            it('- at end => false', () => {
                const email = 'thefourfrogmen@gmail-.com';
                assert.isFalse(validateEmail(email));
            });

            it('. at beginning => false', () => {
                const email = 'thefourfrogmen@.gmail.com';
                assert.isFalse(validateEmail(email));
            });
    
            it('. at end => false', () => {
                const email = 'thefourfrogmen@gmail.com.';
                assert.isFalse(validateEmail(email));
            });

            it('invalid characters: () => false', () => {
                let specialChars = ['\"', '(', ')', ',', '<', '>', `\\`, '[', ']', ';', ':', '|', '{', '}', '~', '\`', '_', '!', '#', '$', '%', '^', '&', '\'', '*', '+', '/', '=', '?'];
                for( let char of specialChars ) {
                    let email = `thefourfrogmen@g${char}mail.com`;
                    assert.isFalse(validateEmail(email));
                }
            });

            it('valid but too long by 1 character (local) => false', () => {
                const email = 'thefourfrogmen@theendisnevertheendisnevertheendisnevertheendisnevertheendisneve.com';
                assert.isFalse(validateEmail(email));
            });
            
            it('valid but too long (local) => false', () => {
                const email = 'thefourfrogmen@theendisnevertheendisnevertheendisnevertheendisnevertheendisnevertheend.com';
                assert.isFalse(validateEmail(email));
            });

            it('valid but too long by 1 character => false', () => {
                const email = 'thefourfrogmen@gmailgmailgmailgmailgmailgmailgmailgmailgmailgmail.gmailgmailgmailgmailgmailgmailgmailgmailgmailgmail.gmailgmailgmailgmailgmailgmailgmailgmailgmailgmail.gmailgmailgmailgmailgmailgmailgmailgmailgmailgmail.gmailgmailgmailgmailgmailgmailgmailgmailgmailgmail';
                assert.isFalse(validateEmail(email));
            });
            
            it('valid but too long => false', () => {
                const email = 'thefourfrogmen@gmailgmailgmailgmailgmailgmailgmailgmailgmailgmail.gmailgmailgmailgmailgmailgmailgmailgmailgmailgmail.gmailgmailgmailgmailgmailgmailgmailgmailgmailgmail.gmailgmailgmailgmailgmailgmailgmailgmailgmailgmail.gmailgmailgmailgmailgmailgmailgmailgmailgmailgmail.com';
                assert.isFalse(validateEmail(email));
            });
        });
    });

    describe('Password', () => {
        it('normal password => true', () => {
            const password = 'I@mag00dp@ssw0rd';
            assert.isTrue(validatePassword(password));
        });

        it('short password => true', () => {
            const password = 'I@mag00dp@ssw0rd';
            assert.isTrue(validatePassword(password));
        });

        it('all valid characters => true', () => {
            const password = 'QWERTYUIOPASDFGHJKLZXCVBNMqwertyuiopasdfghjklzxcvbnm1234567890!@#$%^&*()_+{}[]:;<>,.?~\\-';
            assert.isTrue(validatePassword(password));
        });

        it('missing uppercase password => false', () => {
            const password = 'i@mabadp@ssw0rd';
            assert.isFalse(validatePassword(password));
        });

        it('missing lowercase password => false', () => {
            const password = 'I@MABADPASSW0RD';
            assert.isFalse(validatePassword(password));
        });

        it('missing number password => false', () => {
            const password = 'I@mabadpassword';
            assert.isFalse(validatePassword(password));
        });

        it('missing special character password => false', () => {
            const password = 'Iamabadpassw0rd';
            assert.isFalse(validatePassword(password));
        });

        it('too short password => false', () => {
            const password = 'H1@i';
            assert.isFalse(validatePassword(password));
        });

        it('invalid characters: () => false', () => {
            let specialChars = ['\"', '|', '\`', '\'', '/', '='];
            for( let char of specialChars ) {
                let password = `P@ss${char}w0rd`;
                assert.isFalse(validatePassword(password));
            }
        });
    });
});
