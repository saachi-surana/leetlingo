// Trader-style mocks: one situation, new information at every step, and a
// number or a decision each time. Every number is recomputed by enumeration in
// trader-mocks.test.ts. All situations are original and use play money.

type Common = {
  /** What just happened. */
  news: string;
  ask: string;
  why: string;
};
export type TraderStep = (Common & { kind: 'number'; answer: number; tolerance: number; unit?: '$' | '%' }) | (Common & { kind: 'choice'; options: string[]; answer: number });
export type TraderMock = { id: string; title: string; blurb: string; setup: string; steps: TraderStep[] };

export const TRADER_MOCKS: TraderMock[] = [
  {
    id: 'three-dice',
    title: 'Three hidden dice',
    blurb: 'Fair value, a trade, and news against your position',
    setup: 'Three dice are rolled out of sight. A contract pays their sum in dollars. You can buy or sell one contract at the prices you are shown.',
    steps: [
      { kind: 'number', news: 'Nothing is known yet.', ask: 'What is the contract worth?', answer: 10.5, tolerance: 0.01, unit: '$', why: 'Each die is worth 3.5 on average, and 3 × 3.5 = 10.5.' },
      { kind: 'number', news: 'One die is shown: a 5.', ask: 'What is the contract worth now?', answer: 12, tolerance: 0.01, unit: '$', why: '5 is certain, and the other two are still worth 7 together.' },
      { kind: 'choice', news: 'Someone quotes 12.60 at 13.10. You can sell to them at 12.60, or buy from them at 13.10.', ask: 'What do you do?', options: ['Sell at 12.60', 'Buy at 13.10', 'Nothing'], answer: 0, why: 'The contract is worth 12. Selling at 12.60 earns 0.60 on average.' },
      { kind: 'number', news: 'You are now short one contract. A referee who saw the two hidden dice says, truthfully: "At least one of them is a 6."', ask: 'What is the contract worth now?', answer: 157 / 11, tolerance: 0.02, unit: '$', why: '11 of the 36 rolls have a 6, and their sums add to 102. So the two dice are worth 102/11 = 9.27, and the contract 14.27.' },
      { kind: 'choice', news: 'The quote moves to 13.40 at 13.90.', ask: 'What do you do with your short position?', options: ['Keep it, because buying at 13.90 fixes a loss', 'Buy it back at 13.90', 'Sell another one at 13.40'], answer: 1, why: 'Being short costs 14.27 on average, and you can end it for 13.90. The price you sold at no longer matters.' },
      { kind: 'number', news: 'You bought it back at 13.90.', ask: 'What is your result on the two trades?', answer: -1.3, tolerance: 0.001, unit: '$', why: '12.60 − 13.90 = −1.30. Both decisions were right with what you knew. The news was bad.' },
    ],
  },
  {
    id: 'which-coin',
    title: 'Which coin is it?',
    blurb: 'Updating on evidence, and selling when you were wrong',
    setup: 'A box holds two coins. One is fair. The other, the trick coin, lands heads 3 times in 4. One coin is taken at random and flipped several times. A contract pays $100 if it is the trick coin.',
    steps: [
      { kind: 'number', news: 'No flips yet.', ask: 'What is the contract worth?', answer: 50, tolerance: 0.01, unit: '$', why: 'Both coins are equally likely.' },
      { kind: 'number', news: 'The first flip is heads.', ask: 'What is it worth now?', answer: 60, tolerance: 0.05, unit: '$', why: 'Weigh each coin by how well it explains the flip: 0.75 against 0.5. 0.75/1.25 = 60%.' },
      { kind: 'choice', news: 'The market is 52 at 55. You can sell at 52, or buy at 55.', ask: 'What do you do?', options: ['Nothing, the price is too close', 'Sell at 52', 'Buy at 55'], answer: 2, why: 'You pay 55 for something worth 60.' },
      { kind: 'number', news: 'You own one contract. The second flip is tails.', ask: 'What is it worth now?', answer: 300 / 7, tolerance: 0.1, unit: '$', why: 'Trick coin: 0.75 × 0.25 = 0.1875. Fair coin: 0.5 × 0.5 = 0.25. 0.1875/0.4375 = 3/7, or 42.86.' },
      { kind: 'choice', news: 'Someone bids 47 for your contract, for which you paid 55.', ask: 'What do you do?', options: ['Sell at 47', 'Wait until you can sell at 55 or more', 'Buy a second one at 47 to lower your average price'], answer: 0, why: 'It is worth 42.86 now, so 47 is a good price. What you paid is gone either way.' },
      { kind: 'number', news: 'You sold. The coin will be flipped once more.', ask: 'What is the chance of heads, in percent?', answer: (100 * 17) / 28, tolerance: 0.3, unit: '%', why: '3/7 × 0.75 + 4/7 × 0.5 = 17/28 = 60.7%. Average over the coins, with today\'s weights.' },
    ],
  },
  {
    id: 'red-deck',
    title: 'Six cards',
    blurb: 'Odds that move as cards leave the deck, sizing, and stopping',
    setup: 'A deck has 3 red and 3 black cards, face down. Cards are turned one at a time and not put back.',
    steps: [
      { kind: 'number', news: 'A contract pays $10 if the next card is red.', ask: 'What is it worth?', answer: 5, tolerance: 0.001, unit: '$', why: '3 of 6 cards are red.' },
      { kind: 'number', news: 'The first card is black.', ask: 'What is the same contract on the second card worth?', answer: 6, tolerance: 0.001, unit: '$', why: 'Now 3 of 5 are red.' },
      { kind: 'number', news: 'You have $100, and can buy as many of these contracts as you like at $5.50 each.', ask: 'What percentage of your money should you spend, by the Kelly rule?', answer: 100 / 9, tolerance: 0.3, unit: '%', why: 'You win 4.50 for each 5.50, so the odds are 9/11. Kelly: 0.6 − 0.4 ÷ (9/11) = 11.1%.' },
      { kind: 'number', news: 'The second card is black too. Your contracts pay nothing.', ask: 'What is a contract on the third card worth?', answer: 7.5, tolerance: 0.001, unit: '$', why: '3 of the 4 cards left are red. The loss does not change that.' },
      { kind: 'choice', news: 'A new game with the same four cards, 3 red and 1 black: each red card pays you $1, each black card costs you $1. You may stop at any time.', ask: 'Do you play?', options: ['No, the recent cards were both black', 'Only if the first card is red', 'Yes'], answer: 2, why: 'If you play to the end you win exactly 3 − 1 = 2. So it is worth at least that.' },
      { kind: 'number', news: 'You play, and stop whenever that is best.', ask: 'What is the game worth?', answer: 2.25, tolerance: 0.01, unit: '$', why: 'Work back from the end. With 1 red and 1 black left it is worth 0.50; with 2 and 1, 1.33; with 3 and 1, 0.75 × 2.33 + 0.25 × 2 = 2.25.' },
    ],
  },
  {
    id: 'someone-knows',
    title: 'Someone knows',
    blurb: 'Making a market when half the visitors know the answer',
    setup: 'A number from 1 to 10 is drawn, all equally likely. A contract pays that number in dollars. You must quote to every visitor. Half of the visitors know the number, and trade only when your price is wrong. The other half buy or sell at random.',
    steps: [
      { kind: 'number', news: 'No visitor yet.', ask: 'What is the contract worth?', answer: 5.5, tolerance: 0.001, unit: '$', why: 'The average of 1 to 10.' },
      { kind: 'number', news: 'You quote 4.50 at 6.50. The first visitor buys from you at 6.50.', ask: 'What is the chance that this visitor knows the number, in percent?', answer: 400 / 9, tolerance: 0.3, unit: '%', why: 'Someone who knows buys only at 7 to 10: 0.5 × 0.4 = 0.2. A random visitor buys half the time: 0.25. 0.2/0.45 = 44%.' },
      { kind: 'number', news: 'You are short one contract.', ask: 'What is the contract worth now?', answer: 41 / 6, tolerance: 0.02, unit: '$', why: 'A purchase is three times as likely for each of 7 to 10 as for 1 to 6. (21 + 3 × 34)/(6 + 12) = 6.83.' },
      { kind: 'choice', news: 'The next visitor is at the door.', ask: 'Which quote fits what you know now?', options: ['4.50 at 6.50, as before', '5.80 at 7.80', '6.90 at 8.90'], answer: 1, why: 'It is centered on 6.83. The old quote sells below fair value, and the high one buys above it.' },
      { kind: 'number', news: 'The second visitor buys at 7.80. Half of these visitors know the number as well.', ask: 'What is the contract worth now?', answer: 95 / 12, tolerance: 0.02, unit: '$', why: 'Someone who knows would buy at 7.80 only for 8, 9 or 10. The weights are 1 for 1 to 6, 3 for 7, and 9 for 8 to 10: 285/36 = 7.92.' },
      { kind: 'number', news: 'You sold one at 6.50 and one at 7.80.', ask: 'What is your expected result so far?', answer: 14.3 - 95 / 6, tolerance: 0.03, unit: '$', why: '14.30 taken in, less 2 × 7.92. That is −1.53: the price of trading with people who know. Random visitors must pay for it, through your spread.' },
    ],
  },
  {
    id: 'sealed-box',
    title: 'The sealed box',
    blurb: 'What it means when your offer is accepted',
    setup: 'A box holds between $0 and $100, every amount equally likely. The seller knows the amount, and accepts any offer that is at least that much. You are a better user of the money: the box is worth 1.5 times its content to you.',
    steps: [
      { kind: 'number', news: 'You know only the rules.', ask: 'What does the box hold on average?', answer: 50, tolerance: 0.01, unit: '$', why: 'The middle of 0 to 100.' },
      { kind: 'number', news: 'You offer $60, and the seller accepts.', ask: 'What does the box hold on average now?', answer: 30, tolerance: 0.01, unit: '$', why: 'Accepting tells you that it holds 60 or less. The average of 0 to 60 is 30.' },
      { kind: 'number', news: 'Go back to before the offer.', ask: 'What is the expected profit of offering $60?', answer: -9, tolerance: 0.05, unit: '$', why: 'It is accepted 60% of the time. Then the box is worth 1.5 × 30 = 45 to you, and you paid 60. 0.6 × (−15) = −9.' },
      { kind: 'choice', news: 'You may make one offer.', ask: 'Which is best?', options: ['$50', '$75', 'No offer at all', '$67'], answer: 2, why: 'For any offer b, an accepted box is worth 1.5 × b/2 = 0.75b to you. You always pay more than you get.' },
      { kind: 'number', news: 'An honest inspector says that the box holds at least $40.', ask: 'What is the expected profit of offering $60 now?', answer: 5, tolerance: 0.05, unit: '$', why: 'It is accepted for 40 to 60: 1 time in 3. The average is then 50, worth 75 to you. (75 − 60)/3 = 5.' },
      { kind: 'choice', news: 'Offers must be in tens.', ask: 'Which offer earns the most?', options: ['$60', '$80', '$100', '$50'], answer: 1, why: 'An offer b wins with chance (b − 40)/60 and then earns 30 − b/4. That gives 5 at 60, 6.67 at 80 and 5 at 100.' },
    ],
  },
  {
    id: 'roll-again',
    title: 'Roll again?',
    blurb: 'What a choice is worth, and when to stop',
    setup: 'You roll a die. After each roll you may stop, and are paid that number in dollars, or roll again if you have rolls left. Only the roll you stop on counts.',
    steps: [
      { kind: 'number', news: 'You have one roll.', ask: 'What is the game worth?', answer: 3.5, tolerance: 0.01, unit: '$', why: 'The average of 1 to 6.' },
      { kind: 'number', news: 'You may now roll up to two times.', ask: 'What is the game worth?', answer: 4.25, tolerance: 0.01, unit: '$', why: 'A second roll is worth 3.50, so stop on 4, 5 or 6. That is half the time, and 5 on average. (5 + 3.50)/2 = 4.25.' },
      { kind: 'number', news: 'You may now roll up to three times.', ask: 'What is the game worth?', answer: 14 / 3, tolerance: 0.02, unit: '$', why: 'Two more rolls are worth 4.25, so stop only on 5 or 6. 1/3 × 5.50 + 2/3 × 4.25 = 4.67.' },
      { kind: 'choice', news: 'Your first roll is a 4. Two rolls are left.', ask: 'What do you do?', options: ['Stop, because 4 is above the average roll', 'Roll again', 'It makes no difference'], answer: 1, why: 'The two rolls that are left are worth 4.25 together. Compare with what you can still do, not with an average roll.' },
      { kind: 'choice', news: 'The second roll is a 4 again. One roll is left.', ask: 'What do you do now?', options: ['Roll again', 'It makes no difference', 'Stop'], answer: 2, why: 'One roll is worth only 3.50. The same 4 is now good enough, because you have fewer chances left.' },
      { kind: 'number', news: 'A new game: roll as often as you like, but every roll costs $1, the first one too.', ask: 'What is the game worth, after costs?', answer: 3, tolerance: 0.01, unit: '$', why: 'Stop on 4 or more. That pays 5 on average and takes 2 rolls on average: 5 − 2 = 3. Waiting for a 5 takes 3 rolls and gives 5.50 − 3 = 2.50.' },
    ],
  },
  {
    id: 'two-places',
    title: 'One contract, two places',
    blurb: 'A sure profit, until one side of it fails',
    setup: 'The same contract trades in two places, North and South. You pay a fee of $0.10 for each trade that goes through. A quote of 50 at 51 means that you can sell at 50 and buy at 51.',
    steps: [
      { kind: 'choice', news: 'North is 50.00 at 50.40. South is 50.30 at 50.70.', ask: 'Is there a sure profit?', options: ['Yes, buy in North and sell in South', 'Yes, buy in South and sell in North', 'No'], answer: 2, why: 'The best you can do is buy at 50.40 and sell at 50.30. The quotes overlap.' },
      { kind: 'number', news: 'South moves to 50.90 at 51.20. North stays.', ask: 'What do you earn on one contract if both trades go through?', answer: 0.3, tolerance: 0.001, unit: '$', why: '50.90 − 50.40 = 0.50, less two fees of 0.10.' },
      { kind: 'number', news: 'You buy in North first, then sell in South. 1 time in 5 the bid in South is gone by then, and you sell in North again at 50.00.', ask: 'What is one attempt worth on average?', answer: 0.12, tolerance: 0.005, unit: '$', why: 'It works 4 times in 5, for 0.30. Otherwise you lose 0.40 and two fees, 0.60. 0.8 × 0.30 − 0.2 × 0.60 = 0.12.' },
      { kind: 'choice', news: 'The offer in North is always still there. Only the bid in South disappears.', ask: 'How do you improve this?', options: ['Sell in South first, then buy in North', 'Trade ten contracts at a time', 'Buy in North earlier'], answer: 0, why: 'Do the uncertain part first. If the bid is gone, you have done nothing and lost nothing.' },
      { kind: 'number', news: 'You now sell in South first, and buy in North only if that worked.', ask: 'What is one attempt worth on average?', answer: 0.24, tolerance: 0.005, unit: '$', why: '0.8 × 0.30, and a failure costs nothing.' },
      { kind: 'number', news: 'Others have noticed. The bid in South is now there only 2 times in 5. When you do sell there, the offer in North has moved up to 50.70 in 1 case of 4.', ask: 'What is one attempt worth now?', answer: 0.09, tolerance: 0.004, unit: '$', why: 'After a sale, you earn 0.30 three times in four and 0 otherwise: 0.225. 0.4 × 0.225 = 0.09. A good trade fades as others find it.' },
    ],
  },
];
