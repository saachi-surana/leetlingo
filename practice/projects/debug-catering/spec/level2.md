> Our customer Nordlicht has found a mistake of one cent. They had one lasagne for 19.99, with 10 percent off. That is 17.991, so 17.99, but we charged 17.98. The discount must be rounding down. We never had a complaint from customers without a discount.

**What should happen:** prices are text with up to two decimals, such as `"19.99"`, `"4.5"` or `"12"`. `total` is the sum of quantity times price over all lines. The discount is taken off this sum, and the result is rounded to the nearest cent, once. Half a cent is rounded up.
