// A link to the app's public code, at the bottom of every screen.

export const SOURCE_CODE_URL = 'https://github.com/zayanbek/uiuc-dining-hall-meal-planner'

export default function SourceCodeLink() {
  return (
    <footer className="footnote source-code-link">
      <a href={SOURCE_CODE_URL} target="_blank" rel="noopener noreferrer">
        View the code on GitHub
      </a>
    </footer>
  )
}
