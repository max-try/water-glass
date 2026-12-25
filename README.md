# water-glass

Feeds a phone widget that shows roughly how many glasses of water a day of Claude use evaporates.

Every half hour, a GitHub job sends one tiny message through Anthropic's command-line tool and reads how full the account's 5-hour session and weekly limit are. It saves the numbers in `water.json` on the `data` branch. The file holds percentages and daily totals, and no chat content.

**Setup:** save the output of `claude setup-token` as the repository secret `CLAUDE_CODE_OAUTH_TOKEN`, and your time zone (such as `Europe/London`) as the secret `ZONE`. Never put the token in a file here.

**To stop it:** open Actions > Read usage > `...` > Disable workflow.
