import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LanguageProvider } from "../../../../stores/languageStore";
import { ConditionsSection } from "./ConditionsSection";

type Props = React.ComponentProps<typeof ConditionsSection>;

const baseProps: Props = {
  scopeType: "All",
  setScopeType: () => {},
  courseIds: [],
  toggleCourse: () => {},
  clearCourses: () => {},
  courses: [],
  courseSearch: "",
  setCourseSearch: () => {},
  loadingCourses: false,
  selectedCourseNames: {},
  classIds: [],
  toggleClass: () => {},
  clearClasses: () => {},
  classes: [],
  classSearch: "",
  setClassSearch: () => {},
  loadingClasses: false,
  selectedClassNames: {},
  instructorIds: [],
  toggleInstructor: () => {},
  clearInstructors: () => {},
  instructors: [],
  instructorSearch: "",
  setInstructorSearch: () => {},
  loadingInstructors: false,
  selectedInstructorNames: {},
  internalCourses: [],
  internalCoursesCount: 0,
  loadingInternalCourses: false,
  onManageInternalCourses: () => {},
  isOnlyNewUser: false,
  setIsOnlyNewUser: () => {},
  isNotCombineOther: true,
  setIsNotCombineOther: () => {},
  minLearners: 1,
  setMinLearners: () => {},
};

const render = (overrides: Partial<Props> = {}) =>
  renderToStaticMarkup(
    React.createElement(
      LanguageProvider,
      null,
      React.createElement(ConditionsSection, { ...baseProps, ...overrides }),
    ),
  );

describe("ConditionsSection — 5-scope voucher conditions (BA-BUG-07)", () => {
  it("renders all five scope radio cards", () => {
    const html = render();

    expect(html.match(/type="radio"/g)?.length).toBe(5);
    for (const label of [
      "Tất cả",
      "Khóa học cụ thể",
      "Lớp học cụ thể",
      "Toàn bộ khóa học của giáo viên",
      "Khóa học nội bộ CatSpeak",
    ]) {
      expect(html).toContain(label);
    }
  });

  it("renders the SpecificInstructors picker with the selected teacher", () => {
    const html = render({
      scopeType: "SpecificInstructors",
      instructorIds: [7],
      selectedInstructorNames: { 7: "Nguyễn Văn A" },
      instructors: [
        {
          id: 7,
          fullName: "Nguyễn Văn A",
          username: "teachera",
          email: "teacher.a@catspeak.vn",
          courseCount: 4,
        },
      ],
    });

    expect(html).toContain("Nguyễn Văn A");
    expect(html).toContain("@teachera");
    expect(html).toContain("teacher.a@catspeak.vn");
    expect(html).toContain("4 khóa học");
    expect(html).toContain("Đã chọn: 1");
    expect(html).toContain('value="SpecificInstructors"');
  });

  it("renders the InternalCourses summary and the manage modal trigger", () => {
    const html = render({
      scopeType: "InternalCourses",
      internalCoursesCount: 3,
      internalCourses: [
        {
          id: 11,
          name: "IELTS Nội bộ",
          language: "ENGLISH",
          status: "Active",
          classCount: 2,
          isInternal: true,
        },
      ],
    });

    expect(html).toContain("3 khóa học nội bộ");
    expect(html).toContain("Quản lý khóa học nội bộ");
    expect(html).toContain("IELTS Nội bộ");
  });

  it("shows the CatSpeak internal badge on internal course rows", () => {
    const html = render({
      scopeType: "SpecificCourses",
      courseIds: [21],
      selectedCourseNames: { 21: "Khóa nội bộ" },
      courses: [
        {
          id: 21,
          name: "Khóa nội bộ",
          language: "VIETNAMESE",
          status: "Active",
          classCount: 1,
          isInternal: true,
          instructorName: "Trần Thị B",
        },
      ],
    });

    expect(html).toContain("Nội bộ CatSpeak");
    expect(html).toContain("Trần Thị B");
  });
});
