import OperationsUpdateNotice from './components/OperationsUpdateNotice';
import {useTranslation} from 'react-i18next';
import React from "react";
import ReactDOM from "react-dom/client";
import i18n from "./i18n/i18n";

import { BrowserRouter } from "react-router-dom";
import { I18nextProvider } from "react-i18next";
import "./index.css";

import App from "./App.jsx";

function UpdateNotice(){const {i18n}=useTranslation();return <OperationsUpdateNotice language={i18n.language}/>;}

ReactDOM.createRoot(document.getElementById("root")).render(
  <I18nextProvider i18n={i18n}>
    <BrowserRouter>
      <UpdateNotice />
      <App />
    </BrowserRouter>
  </I18nextProvider>
);