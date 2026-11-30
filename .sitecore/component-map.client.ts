// Client-safe component map for App Router
import { NextjsContentSdkComponent } from '@sitecore-content-sdk/nextjs';


import { BYOCClientWrapper, FEaaSClientWrapper } from '@sitecore-content-sdk/nextjs';
import { Form } from '@sitecore-content-sdk/nextjs';

// end of built-in import section
import * as VideoPlayer from 'src/components/video/VideoPlayer';
import * as NavigationMenu from 'src/components/navigation/NavigationMenu';
import * as ImageSliderCarousel from 'src/components/image-slider/ImageSliderCarousel';
import * as FooterNavigation from 'src/components/footer/FooterNavigation';
import * as FaqAccordion from 'src/components/faq/FaqAccordion';
import * as InteractiveContentSwitcher from 'src/components/content-list/InteractiveContentSwitcher';
import * as ContentBlock from 'src/components/content-block/ContentBlock';
import * as CountUp from 'src/components/company-statistics/CountUp';
import * as BlogListing from 'src/components/blog-list/BlogListing';
import * as ArticleContentsNav from 'src/components/article/ArticleContentsNav';
import * as AccordionList from 'src/components/accordion/AccordionList';

export const componentMap = new Map<string, NextjsContentSdkComponent>([
  ['BYOCWrapper', BYOCClientWrapper],
  ['FEaaSWrapper', FEaaSClientWrapper],
  ['Form', Form],
  ['VideoPlayer', { ...VideoPlayer }],
  ['NavigationMenu', { ...NavigationMenu }],
  ['ImageSliderCarousel', { ...ImageSliderCarousel }],
  ['FooterNavigation', { ...FooterNavigation }],
  ['FaqAccordion', { ...FaqAccordion }],
  ['InteractiveContentSwitcher', { ...InteractiveContentSwitcher }],
  ['ContentBlock', { ...ContentBlock }],
  ['CountUp', { ...CountUp }],
  ['BlogListing', { ...BlogListing }],
  ['ArticleContentsNav', { ...ArticleContentsNav }],
  ['AccordionList', { ...AccordionList }],
]);

export default componentMap;
